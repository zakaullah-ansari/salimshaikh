import type { Actor, Status } from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import {
  transitionStatus,
  type LifecycleRow,
  type StatusTransition,
} from "./lifecycle"

export interface BulkTransitionPlan<TRow extends LifecycleRow> {
  /** Rows whose status will actually change (idempotent rows excluded). */
  toChange: TRow[]
  unchangedIds: string[]
  nextStatus: Status
}

/**
 * All-or-nothing bulk planning: if ANY requested id is missing, soft-deleted,
 * or in an invalid state (e.g. publishing an archived row), the whole request
 * fails before a single row is written.
 */
export function planBulkTransition<TRow extends LifecycleRow>(
  foundRows: readonly TRow[],
  requestedIds: readonly string[],
  transition: StatusTransition
): BulkTransitionPlan<TRow> {
  const uniqueIds = [...new Set(requestedIds)]
  const byId = new Map(foundRows.map((row) => [row.id, row]))

  const missing = uniqueIds.filter(
    (id) => !byId.has(id) || byId.get(id)?.deletedAt !== null
  )
  if (missing.length > 0) {
    throw new ServiceError(
      "NOT_FOUND",
      "One or more selected items were not found or are in the trash. Refresh and try again."
    )
  }

  // Validate transitions across the entire batch before mutating anything.
  for (const id of uniqueIds) {
    transitionStatus(byId.get(id)!.status, transition)
  }

  const toChange: TRow[] = []
  const unchangedIds: string[] = []

  for (const id of uniqueIds) {
    const row = byId.get(id)!
    const target = transitionStatus(row.status, transition)
    if (target === row.status) {
      unchangedIds.push(id)
    } else {
      toChange.push(row)
    }
  }

  // Every changed row for a given transition shares the same target status.
  const nextStatus = toChange[0]
    ? transitionStatus(toChange[0].status, transition)
    : "DRAFT"

  return { toChange, unchangedIds, nextStatus }
}

export interface BulkTransitionRepo<TRow extends LifecycleRow> {
  findManyByIds(
    ids: readonly string[]
  ): Promise<(TRow & { publishedAt?: Date | null })[]>
  /**
   * Applies `status` to all `ids`. When `publishedAt` is provided, repositories
   * MUST only set it where `publishedAt` is currently null (first publish).
   */
  updateManyStatus(
    ids: readonly string[],
    data: { status: Status; publishedAt?: Date }
  ): Promise<TRow[]>
}

export async function runBulkTransition<TRow extends LifecycleRow>(
  actor: Actor | null | undefined,
  input: { ids: readonly string[]; transition: StatusTransition },
  repo: BulkTransitionRepo<TRow>,
  clock: Clock = systemClock
): Promise<{
  changedCount: number
  updated: TRow[]
  plan: BulkTransitionPlan<TRow>
}> {
  assertAdmin(actor)
  if (input.ids.length === 0) {
    throw new ServiceError("VALIDATION", "Select at least one item.")
  }
  const rows = await repo.findManyByIds(input.ids)
  const plan = planBulkTransition(rows, input.ids, input.transition)
  if (plan.toChange.length === 0) {
    return { changedCount: 0, updated: [], plan }
  }
  const needsFirstPublish =
    plan.nextStatus === "PUBLISHED" &&
    plan.toChange.some((row) => "publishedAt" in row && row.publishedAt == null)
  const updated = await repo.updateManyStatus(
    plan.toChange.map((row) => row.id),
    {
      status: plan.nextStatus,
      ...(needsFirstPublish ? { publishedAt: clock.now() } : {}),
    }
  )
  return { changedCount: updated.length, updated, plan }
}
