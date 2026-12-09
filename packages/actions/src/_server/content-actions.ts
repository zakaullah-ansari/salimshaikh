import { redirect } from "next/navigation"
import {
  entityIdInputSchema,
  type ActionResult,
  type Actor,
  type BulkTransitionInput,
  type ReorderInput,
  type Status,
  type StatusTransitionInput,
} from "@workspace/schemas"
import type {
  ContentLifecycleRepo,
  ContentRow,
  ContentStore,
} from "@workspace/services"
import { toActionFailure } from "./action-result"
import {
  runAdminBulkAction,
  runAdminHardDeleteAction,
  runAdminMutation,
  runAdminReorderAction,
  runAdminTransitionAction,
  toAuditSnapshot,
  type AdminCacheModule,
  type RevalidateInput,
} from "./crud-action"
import { getActionContext } from "./request-context"

export type ContentFormState<TDomain> = ActionResult<TDomain> | null

export interface ContentActionHandlersConfig<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain extends { id: string; status: Status },
> {
  schema: { parse(value: unknown): TInput }
  decodeForm: (formData: FormData) => Record<string, unknown>
  entity: string
  cacheModule: AdminCacheModule
  /** Admin list base path, e.g. `/admin/publications`. */
  basePath: string
  /**
   * Public routes expiring with every admin mutation. Dynamic segments must
   * use `{ path: "/items/[slug]", type: "page" }` (Step 12 public surfaces).
   */
  publicPaths?: readonly RevalidateInput[]
  getStore: () => ContentStore<TRow>
  createItem: (actor: Actor, input: TInput) => Promise<TDomain>
  updateItem: (
    actor: Actor,
    id: string,
    input: TInput
  ) => Promise<{ before: TDomain; after: TDomain }>
}

function repoOf<TRow extends ContentRow>(
  store: ContentStore<TRow>
): ContentLifecycleRepo<TRow> {
  return store
}

/**
 * Builds all 6 standard CRUD action bodies for a content module. Each module's
 * `"use server"` file re-exports thin async wrappers (Next's requirement) that
 * delegate here — zero duplicated auth/cache/audit/redirect logic.
 */
export function createContentActionHandlers<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain extends { id: string; status: Status },
>(config: ContentActionHandlersConfig<TRow, TInput, TDomain>) {
  type FormState = ContentFormState<TDomain>
  // `/` renders published rows for all 12 modules; expire it alongside admin lists.
  const basePaths: readonly RevalidateInput[] = [
    config.basePath,
    "/admin",
    "/admin/audit",
    "/",
    ...(config.publicPaths ?? []),
  ]

  async function createAction(
    _prev: FormState,
    formData: FormData
  ): Promise<FormState> {
    const result = await runAdminMutation<TInput, TDomain>(
      config.decodeForm(formData),
      {
        schema: config.schema,
        entity: config.entity,
        action: "CREATE",
        cacheModule: config.cacheModule,
        revalidatePaths: basePaths,
        getEntityId: (item) => item.id,
        getDiff: (item) => ({ before: null, after: toAuditSnapshot(item) }),
        run: ({ actor, input }) => config.createItem(actor, input),
      }
    )
    if (!result.ok) return result
    const flag = result.data.status === "PUBLISHED" ? "published" : "created"
    redirect(`${config.basePath}?saved=${flag}`)
  }

  async function updateAction(
    _prev: FormState,
    formData: FormData
  ): Promise<FormState> {
    const context = await getActionContext()
    const parsedId = entityIdInputSchema.safeParse({ id: formData.get("id") })
    if (!parsedId.success) {
      return toActionFailure(parsedId.error, context)
    }
    const { id } = parsedId.data

    const result = await runAdminMutation<
      TInput,
      { before: TDomain; after: TDomain }
    >(config.decodeForm(formData), {
      schema: config.schema,
      entity: config.entity,
      action: "UPDATE",
      cacheModule: config.cacheModule,
      revalidatePaths: [...basePaths, `${config.basePath}/${id}/edit`],
      getEntityId: (outcome) => outcome.after.id,
      getDiff: (outcome) => ({
        before: toAuditSnapshot(outcome.before),
        after: toAuditSnapshot(outcome.after),
      }),
      run: ({ actor, input }) => config.updateItem(actor, id, input),
    })
    if (!result.ok) return result
    const { before, after } = result.data
    const flag =
      before.status !== "PUBLISHED" && after.status === "PUBLISHED"
        ? "published"
        : "updated"
    redirect(`${config.basePath}?saved=${flag}`)
  }

  async function transitionAction(
    input: StatusTransitionInput
  ): Promise<ActionResult<unknown>> {
    const store = config.getStore()
    return runAdminTransitionAction(input, {
      entity: config.entity,
      entityLabel: store.entityLabel,
      cacheModule: config.cacheModule,
      revalidatePaths: basePaths,
      repo: repoOf(store),
    })
  }

  async function bulkAction(
    input: BulkTransitionInput
  ): Promise<ActionResult<unknown>> {
    return runAdminBulkAction(input, {
      entity: config.entity,
      cacheModule: config.cacheModule,
      revalidatePaths: basePaths,
      repo: repoOf(config.getStore()),
    })
  }

  async function hardDeleteAction(
    _prev: ActionResult<unknown> | null,
    formData: FormData
  ): Promise<ActionResult<unknown> | null> {
    const store = config.getStore()
    return runAdminHardDeleteAction(
      {
        id: formData.get("id"),
        confirmTitle: formData.get("confirmTitle"),
      },
      {
        entity: config.entity,
        entityLabel: store.entityLabel,
        cacheModule: config.cacheModule,
        revalidatePaths: basePaths,
        repo: repoOf(store),
      }
    )
  }

  async function reorderAction(
    input: ReorderInput
  ): Promise<ActionResult<unknown>> {
    return runAdminReorderAction(input, {
      entity: config.entity,
      cacheModule: config.cacheModule,
      revalidatePaths: basePaths,
      repo: repoOf(config.getStore()),
    })
  }

  return {
    createAction,
    updateAction,
    transitionAction,
    bulkAction,
    hardDeleteAction,
    reorderAction,
  }
}
