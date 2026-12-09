import { revalidatePath, updateTag } from "next/cache"
import {
  CACHE_TAGS,
  bulkTransitionInputSchema,
  entityIdInputSchema,
  hardDeleteInputSchema,
  reorderInputSchema,
  statusTransitionInputSchema,
  type ActionResult,
  type Actor,
  type AuditAction,
  type AuditDiff,
  type BulkTransitionInput,
  type CacheTag,
  type EntityIdInput,
  type HardDeleteInput,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  AUDIT_ACTION_FOR_TRANSITION,
  redactSensitive,
  runBulkTransition,
  runHardDelete,
  runReorder,
  runStatusTransition,
  type BulkTransitionRepo,
  type HardDeleteRepo,
  type LifecycleRow,
  type ReorderRepo,
  type StatusTransition,
  type StatusTransitionRepo,
  type StatusTransitionResult,
} from "@workspace/services"
import { toActionFailure } from "./action-result"
import { scheduleAudit } from "./audit"
import { requireAdmin } from "./auth-context"
import { getActionContext, type ActionContext } from "./request-context"

/** Structural parser keeps `@workspace/actions` decoupled from a direct `zod` dep. */
export interface InputParser<T> {
  parse(value: unknown): T
}

/**
 * A route to expire via `revalidatePath`. Dynamic segments (e.g.
 * `/articles/[slug]`) must pass `type: "page"` (Next.js requirement).
 */
export interface RevalidateTarget {
  path: string
  type?: "page" | "layout"
}

export type RevalidateInput = string | RevalidateTarget

/**
 * De-duplicates mixed string/target revalidate inputs (keyed by
 * `type:path`) and applies `revalidatePath` once per unique route.
 */
export function runRevalidateTargets(
  targets: readonly RevalidateInput[] | undefined
): void {
  const seen = new Map<string, RevalidateTarget>()
  for (const raw of targets ?? []) {
    const target = typeof raw === "string" ? { path: raw } : raw
    seen.set(`${target.type ?? ""}:${target.path}`, target)
  }
  for (const target of seen.values()) {
    revalidatePath(target.path, target.type)
  }
}

export type AdminCacheModule = Exclude<keyof typeof CACHE_TAGS, "home">

/** Converts a domain row/object into a redacted JSON-safe audit record. */
export function toAuditSnapshot(
  value: unknown
): Record<string, unknown> | null {
  if (value === null || value === undefined) return null
  const redacted = redactSensitive(value)
  if (Array.isArray(redacted)) return { items: redacted }
  if (redacted && typeof redacted === "object") {
    return redacted as Record<string, unknown>
  }
  return { value: redacted }
}

export interface AdminMutationContext<TInput> {
  actor: Actor
  input: TInput
  context: ActionContext
}

export interface AdminMutationOptions<TInput, TData> {
  schema: InputParser<TInput>
  entity: string
  action: AuditAction | ((input: TInput) => AuditAction)
  /** Overrides `action` from the mutation outcome (e.g. singleton CREATE vs UPDATE). */
  resolveAction?: (data: TData, input: TInput) => AuditAction
  /** Invalidates `CACHE_TAGS[cacheModule]` + `public:home` via `updateTag`. */
  cacheModule?: AdminCacheModule
  /** Additional cache tags beyond `cacheModule`. */
  tags?: readonly CacheTag[]
  /** Admin paths to expire so router-cache navigations see fresh rows. */
  revalidatePaths?: readonly RevalidateInput[]
  /** Return false to skip tag churn + audit row (idempotent no-op). */
  shouldCommitEffects?: (data: TData) => boolean
  getEntityId?: (data: TData, input: TInput) => string | null
  getDiff?: (data: TData, input: TInput) => AuditDiff | null | undefined
  run: (ctx: AdminMutationContext<TInput>) => Promise<TData>
}

/**
 * Single entry-point for authenticated admin Server Actions:
 * 1. Correlation-ID request context + rotating-session `requireAdmin()`
 * 2. Zod input validation (mapped to fieldErrors via `toActionFailure`)
 * 3. Domain service execution
 * 4. Immediate read-your-writes cache expiry (`updateTag`) + path revalidation
 * 5. Fire-and-forget redacted append-only audit via `after()`
 */
export async function runAdminMutation<TInput, TData>(
  rawInput: unknown,
  options: AdminMutationOptions<TInput, TData>
): Promise<ActionResult<TData>> {
  const context = await getActionContext()
  try {
    const actor = await requireAdmin()
    const input = options.schema.parse(rawInput)
    const data = await options.run({ actor, input, context })

    if (options.shouldCommitEffects?.(data) === false) {
      return { ok: true, data }
    }

    const tags = new Set<CacheTag>(options.tags ?? [])
    if (options.cacheModule) {
      tags.add(CACHE_TAGS[options.cacheModule])
      tags.add(CACHE_TAGS.home)
    }
    for (const tag of tags) {
      updateTag(tag)
    }
    runRevalidateTargets(options.revalidatePaths)

    const rawDiff = options.getDiff?.(data, input)
    const diff: AuditDiff | null = rawDiff
      ? {
          before: toAuditSnapshot(rawDiff.before),
          after: toAuditSnapshot(rawDiff.after),
        }
      : null

    scheduleAudit(context, {
      actorId: actor.id,
      actorEmail: actor.email,
      action:
        options.resolveAction?.(data, input) ??
        (typeof options.action === "function"
          ? options.action(input)
          : options.action),
      entity: options.entity,
      entityId: options.getEntityId?.(data, input) ?? null,
      diff,
    })

    return { ok: true, data }
  } catch (error) {
    return toActionFailure(error, context)
  }
}

export interface AdminStatusActionOptions<TRow extends LifecycleRow> {
  transition: StatusTransition
  entity: string
  entityLabel: string
  cacheModule: AdminCacheModule
  revalidatePaths?: readonly RevalidateInput[]
  repo: StatusTransitionRepo<TRow>
}

/** Shared publish / move-to-draft / archive / restore action body. */
export async function runAdminStatusAction<TRow extends LifecycleRow>(
  rawInput: unknown,
  options: AdminStatusActionOptions<TRow>
) {
  return runAdminMutation<EntityIdInput, StatusTransitionResult<TRow>>(
    rawInput,
    {
      schema: entityIdInputSchema,
      entity: options.entity,
      action: AUDIT_ACTION_FOR_TRANSITION[options.transition],
      cacheModule: options.cacheModule,
      revalidatePaths: options.revalidatePaths,
      shouldCommitEffects: (outcome) => outcome.changed,
      getEntityId: (_outcome, input) => input.id,
      getDiff: (outcome) => ({
        before: { id: outcome.before.id, status: outcome.before.status },
        after: { id: outcome.after.id, status: outcome.after.status },
      }),
      run: ({ actor, input }) =>
        runStatusTransition(
          actor,
          input.id,
          options.transition,
          options.repo,
          options.entityLabel
        ),
    }
  )
}

/** Single `{ id, transition }` action for client row menus. */
export async function runAdminTransitionAction<TRow extends LifecycleRow>(
  rawInput: unknown,
  options: Omit<AdminStatusActionOptions<TRow>, "transition">
) {
  return runAdminMutation<StatusTransitionInput, StatusTransitionResult<TRow>>(
    rawInput,
    {
      schema: statusTransitionInputSchema,
      entity: options.entity,
      action: (input) => AUDIT_ACTION_FOR_TRANSITION[input.transition],
      cacheModule: options.cacheModule,
      revalidatePaths: options.revalidatePaths,
      shouldCommitEffects: (outcome) => outcome.changed,
      getEntityId: (_outcome, input) => input.id,
      getDiff: (outcome) => ({
        before: { id: outcome.before.id, status: outcome.before.status },
        after: { id: outcome.after.id, status: outcome.after.status },
      }),
      run: ({ actor, input }) =>
        runStatusTransition(
          actor,
          input.id,
          input.transition,
          options.repo,
          options.entityLabel
        ),
    }
  )
}

export interface AdminBulkActionOptions<TRow extends LifecycleRow> {
  entity: string
  cacheModule: AdminCacheModule
  revalidatePaths?: readonly RevalidateInput[]
  repo: BulkTransitionRepo<TRow>
}

/** All-or-nothing `{ ids, transition }` bulk status action. */
export async function runAdminBulkAction<TRow extends LifecycleRow>(
  rawInput: unknown,
  options: AdminBulkActionOptions<TRow>
) {
  return runAdminMutation<
    BulkTransitionInput,
    { changedCount: number; updated: TRow[] }
  >(rawInput, {
    schema: bulkTransitionInputSchema,
    entity: options.entity,
    action: (input) => AUDIT_ACTION_FOR_TRANSITION[input.transition],
    cacheModule: options.cacheModule,
    revalidatePaths: options.revalidatePaths,
    shouldCommitEffects: (outcome) => outcome.changedCount > 0,
    getDiff: (outcome, input) => ({
      before: { ids: input.ids, transition: input.transition },
      after: {
        changedCount: outcome.changedCount,
        ids: outcome.updated.map((row) => row.id),
      },
    }),
    run: ({ actor, input }) => runBulkTransition(actor, input, options.repo),
  })
}

export interface AdminReorderActionOptions<TRow> {
  entity: string
  cacheModule: AdminCacheModule
  revalidatePaths?: readonly RevalidateInput[]
  repo: ReorderRepo<TRow>
}

/** Validated, dense, no-op-aware `{ items: [{ id, order }] }` reorder action. */
export async function runAdminReorderAction<TRow>(
  rawInput: unknown,
  options: AdminReorderActionOptions<TRow>
) {
  return runAdminMutation<ReorderInput, { changed: boolean; items: TRow[] }>(
    rawInput,
    {
      schema: reorderInputSchema,
      entity: options.entity,
      action: "REORDER",
      cacheModule: options.cacheModule,
      revalidatePaths: options.revalidatePaths,
      shouldCommitEffects: (outcome) => outcome.changed,
      getDiff: (outcome) => ({
        before: null,
        after: {
          order: outcome.items.map((row, index) => ({
            id: (row as { id?: string }).id ?? null,
            order: index,
          })),
        },
      }),
      run: ({ actor, input }) => runReorder(actor, input.items, options.repo),
    }
  )
}

export interface AdminHardDeleteActionOptions<TRow extends LifecycleRow> {
  entity: string
  entityLabel: string
  cacheModule: AdminCacheModule
  revalidatePaths?: readonly RevalidateInput[]
  repo: HardDeleteRepo<TRow>
}

/** Shared archived-only + typed-title permanent deletion action body. */
export async function runAdminHardDeleteAction<TRow extends LifecycleRow>(
  rawInput: unknown,
  options: AdminHardDeleteActionOptions<TRow>
) {
  return runAdminMutation<HardDeleteInput, { deleted: TRow }>(rawInput, {
    schema: hardDeleteInputSchema,
    entity: options.entity,
    action: "DELETE",
    cacheModule: options.cacheModule,
    revalidatePaths: options.revalidatePaths,
    getEntityId: (result) => result.deleted.id,
    getDiff: (result) => ({
      before: toAuditSnapshot(result.deleted),
      after: null,
    }),
    run: ({ actor, input }) =>
      runHardDelete(actor, input, options.repo, options.entityLabel),
  })
}
