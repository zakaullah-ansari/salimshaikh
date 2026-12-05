import {
  STATUS_TRANSITIONS,
  type Actor,
  type AuditAction,
  type Status,
  type StatusTransition,
} from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"

export { STATUS_TRANSITIONS }
export type { StatusTransition }

export const AUDIT_ACTION_FOR_TRANSITION: Record<
  StatusTransition,
  AuditAction
> = {
  PUBLISH: "PUBLISH",
  DRAFT: "UPDATE",
  ARCHIVE: "ARCHIVE",
  RESTORE: "RESTORE",
}

/**
 * Status state machine:
 * - DRAFT <-> PUBLISHED
 * - DRAFT | PUBLISHED -> ARCHIVED
 * - ARCHIVED -> RESTORE -> DRAFT (must restore before re-publishing)
 * Idempotent transitions to the current status are no-ops.
 */
export function transitionStatus(
  current: Status,
  transition: StatusTransition
): Status {
  switch (transition) {
    case "PUBLISH":
      if (current === "ARCHIVED") {
        throw new ServiceError(
          "CONFLICT",
          "Restore this archived item before publishing it."
        )
      }
      return "PUBLISHED"
    case "DRAFT":
      if (current === "ARCHIVED") {
        throw new ServiceError(
          "CONFLICT",
          "Restore this archived item before moving it to draft."
        )
      }
      return "DRAFT"
    case "ARCHIVE":
      return "ARCHIVED"
    case "RESTORE":
      return current === "ARCHIVED" ? "DRAFT" : current
  }
}

export interface HardDeleteGuardInput {
  status: Status
  expectedTitle: string
  confirmTitle: string
  entityLabel?: string
}

/** Locked policy: permanent deletion requires ARCHIVED status + exact typed title. */
export function assertHardDeleteAllowed({
  status,
  expectedTitle,
  confirmTitle,
  entityLabel = "item",
}: HardDeleteGuardInput): void {
  if (status !== "ARCHIVED") {
    throw new ServiceError(
      "CONFLICT",
      `Archive this ${entityLabel.toLowerCase()} before permanently deleting it.`
    )
  }
  const expected = expectedTitle.trim()
  if (!expected || confirmTitle.trim() !== expected) {
    const message =
      "The confirmation title does not match. Type the exact title to permanently delete."
    throw new ServiceError("VALIDATION", message, {
      fieldErrors: { confirmTitle: [message] },
    })
  }
}

export interface LifecycleRow {
  id: string
  status: Status
  deletedAt: Date | null
}

export interface MutationOutcome<TRow> {
  before: TRow
  after: TRow
  /** False when the row was already in the desired state (no write/audit needed). */
  changed: boolean
}

export interface StatusTransitionResult<
  TRow extends LifecycleRow,
> extends MutationOutcome<TRow> {
  previousStatus: Status
  nextStatus: Status
}

export interface StatusTransitionRepo<TRow extends LifecycleRow> {
  findById(id: string): Promise<(TRow & { publishedAt?: Date | null }) | null>
  updateStatus(
    id: string,
    data: { status: Status; publishedAt?: Date },
    /** Optimistic concurrency guard: abort if status changed since read. */
    expectedStatus?: Status
  ): Promise<TRow>
}

export async function runStatusTransition<TRow extends LifecycleRow>(
  actor: Actor | null | undefined,
  id: string,
  transition: StatusTransition,
  repo: StatusTransitionRepo<TRow>,
  entityLabel = "Item",
  clock: Clock = systemClock
): Promise<StatusTransitionResult<TRow>> {
  assertAdmin(actor)
  const row = await repo.findById(id)
  if (!row || row.deletedAt) {
    throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`)
  }

  const nextStatus = transitionStatus(row.status, transition)
  if (nextStatus === row.status) {
    return {
      before: row,
      after: row,
      changed: false,
      previousStatus: row.status,
      nextStatus,
    }
  }

  const data: { status: Status; publishedAt?: Date } = { status: nextStatus }
  if (
    nextStatus === "PUBLISHED" &&
    "publishedAt" in row &&
    row.publishedAt == null
  ) {
    data.publishedAt = clock.now()
  }

  const after = await repo.updateStatus(id, data, row.status)
  return {
    before: row,
    after,
    changed: true,
    previousStatus: row.status,
    nextStatus,
  }
}

export interface TrashRepo<TRow extends LifecycleRow> {
  /** Must include soft-deleted rows. */
  findByIdIncludingDeleted(id: string): Promise<TRow | null>
  setDeletedAt(id: string, deletedAt: Date | null): Promise<TRow>
}

export async function runSoftDelete<TRow extends LifecycleRow>(
  actor: Actor | null | undefined,
  id: string,
  repo: TrashRepo<TRow>,
  entityLabel = "Item",
  clock: Clock = systemClock
): Promise<MutationOutcome<TRow>> {
  assertAdmin(actor)
  const row = await repo.findByIdIncludingDeleted(id)
  if (!row) throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`)
  if (row.deletedAt) return { before: row, after: row, changed: false }
  const after = await repo.setDeletedAt(id, clock.now())
  return { before: row, after, changed: true }
}

export async function runRestoreFromTrash<TRow extends LifecycleRow>(
  actor: Actor | null | undefined,
  id: string,
  repo: TrashRepo<TRow>,
  entityLabel = "Item"
): Promise<MutationOutcome<TRow>> {
  assertAdmin(actor)
  const row = await repo.findByIdIncludingDeleted(id)
  if (!row) throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`)
  if (!row.deletedAt) return { before: row, after: row, changed: false }
  const after = await repo.setDeletedAt(id, null)
  return { before: row, after, changed: true }
}

function prismaErrorCode(error: unknown): string | null {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: unknown }).code
    return typeof code === "string" ? code : null
  }
  return null
}

export interface HardDeleteRepo<TRow extends LifecycleRow> {
  findByIdIncludingDeleted(id: string): Promise<TRow | null>
  getConfirmationText(row: TRow): string
  deleteById(id: string): Promise<void>
}

export async function runHardDelete<TRow extends LifecycleRow>(
  actor: Actor | null | undefined,
  input: { id: string; confirmTitle: string },
  repo: HardDeleteRepo<TRow>,
  entityLabel = "Item"
): Promise<{ deleted: TRow }> {
  assertAdmin(actor)
  const row = await repo.findByIdIncludingDeleted(input.id)
  if (!row) throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`)

  assertHardDeleteAllowed({
    status: row.status,
    expectedTitle: repo.getConfirmationText(row),
    confirmTitle: input.confirmTitle,
    entityLabel,
  })

  try {
    await repo.deleteById(input.id)
  } catch (error) {
    const code = prismaErrorCode(error)
    if (code === "P2003") {
      throw new ServiceError(
        "CONFLICT",
        `This ${entityLabel.toLowerCase()} is still referenced and cannot be permanently deleted.`,
        { cause: error }
      )
    }
    if (code === "P2025") {
      throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`, {
        cause: error,
      })
    }
    throw error
  }

  return { deleted: row }
}
