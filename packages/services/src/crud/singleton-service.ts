import {
  singletonRevisionSchema,
  type Actor,
  type Status,
} from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import type { MediaRefCheck } from "./media-refs"
import { mapPrismaWriteError } from "./prisma-errors"

export interface SingletonRow {
  key: string
  status: Status
  updatedAt: Date
  deletedAt: Date | null
}

/** Structural subset of Prisma's `profile` / `settings` delegates. */
export interface SingletonDelegate<TRow extends SingletonRow> {
  findFirst(args: { where: Record<string, unknown> }): Promise<TRow | null>
  create(args: { data: Record<string, unknown> }): Promise<TRow>
  updateMany(args: {
    where: Record<string, unknown>
    data: Record<string, unknown>
  }): Promise<{ count: number }>
}

export interface SingletonSaveOutcome<TDomain> {
  created: boolean
  before: TDomain | null
  after: TDomain
}

export interface SingletonWriteConfig<
  TRow extends SingletonRow,
  TInput,
  TDomain,
> {
  singletonKey: string
  entityLabel: string
  schema: { parse(value: unknown): TInput }
  mapRow: (row: TRow) => TDomain
  toData: (input: TInput) => Record<string, unknown>
  /** Requested status (`Profile`), or undefined when fixed (`Settings`). */
  getRequestedStatus?: (input: TInput) => Status
  validateMediaRefs?: (checks: readonly MediaRefCheck[]) => Promise<void>
  mediaRefs: (input: TInput) => MediaRefCheck[]
}

function changedMessage(entityLabel: string): string {
  return `Your ${entityLabel} changed in another tab or session. Reload to review the latest saved version before applying your edits.`
}

/**
 * Create-on-first-save + optimistic compare-and-swap updates for `key="default"`
 * singletons (`Profile`, `Settings`):
 * - `expectedUpdatedAt === ""` asserts the singleton does not exist yet.
 * - Non-empty `expectedUpdatedAt` must match both in memory and atomically in
 *   `updateMany({ where: { key, deletedAt: null, updatedAt } })`.
 * - `updatedAt` strictly advances even under a frozen clock so tokens never repeat.
 * - Direct `ARCHIVED -> DRAFT|PUBLISHED` edits stay blocked (locked lifecycle).
 */
export async function saveSingletonItem<
  TRow extends SingletonRow,
  TInput,
  TDomain,
>(
  actor: Actor | null | undefined,
  rawInput: unknown,
  rawRevision: unknown,
  delegate: SingletonDelegate<TRow>,
  config: SingletonWriteConfig<TRow, TInput, TDomain>,
  clock: Clock = systemClock
): Promise<SingletonSaveOutcome<TDomain>> {
  assertAdmin(actor)
  const revision = singletonRevisionSchema.parse(
    typeof rawRevision === "string" ? rawRevision : ""
  )
  const input = config.schema.parse(rawInput)
  const { singletonKey: key, entityLabel } = config

  const existing = await delegate.findFirst({
    where: { key, deletedAt: null },
  })

  if (revision === "" && existing) {
    throw new ServiceError("CONFLICT", changedMessage(entityLabel))
  }
  if (
    revision !== "" &&
    (!existing || existing.updatedAt.getTime() !== Date.parse(revision))
  ) {
    throw new ServiceError("CONFLICT", changedMessage(entityLabel))
  }

  const requested =
    config.getRequestedStatus?.(input) ??
    existing?.status ??
    ("PUBLISHED" as Status)

  if (existing?.status === "ARCHIVED" && requested !== "ARCHIVED") {
    const message = `Restore this archived ${entityLabel} before changing its publication status.`
    throw new ServiceError("CONFLICT", message, {
      fieldErrors: { status: [message] },
    })
  }

  if (config.validateMediaRefs) {
    await config.validateMediaRefs(config.mediaRefs(input))
  }

  const now = clock.now()
  const nextUpdatedAt =
    existing && now.getTime() <= existing.updatedAt.getTime()
      ? new Date(existing.updatedAt.getTime() + 1)
      : now

  const data: Record<string, unknown> = {
    ...config.toData(input),
    status: existing?.status === "ARCHIVED" ? "ARCHIVED" : requested,
    updatedAt: nextUpdatedAt,
  }

  if (!existing) {
    try {
      const created = await delegate.create({ data: { key, ...data } })
      return { created: true, before: null, after: config.mapRow(created) }
    } catch (error) {
      mapPrismaWriteError(error, {
        entityLabel,
        uniqueMessages: { key: changedMessage(entityLabel) },
      })
    }
  }

  const { count } = await delegate.updateMany({
    where: { key, deletedAt: null, updatedAt: existing.updatedAt },
    data,
  })
  if (count === 0) {
    throw new ServiceError("CONFLICT", changedMessage(entityLabel))
  }

  const updated = await delegate.findFirst({ where: { key, deletedAt: null } })
  if (!updated) {
    throw new ServiceError(
      "NOT_FOUND",
      `${entityLabel.charAt(0).toUpperCase()}${entityLabel.slice(1)} not found.`
    )
  }

  return {
    created: false,
    before: config.mapRow(existing),
    after: config.mapRow(updated),
  }
}
