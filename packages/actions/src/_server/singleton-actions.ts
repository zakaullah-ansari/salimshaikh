import { redirect } from "next/navigation"
import type { Actor, Status } from "@workspace/schemas"
import type { SingletonSaveOutcome } from "@workspace/services"
import {
  runAdminMutation,
  toAuditSnapshot,
  type AdminCacheModule,
} from "./crud-action"
import type { ContentFormState } from "./content-actions"

export interface SingletonActionHandlersConfig<TInput, TDomain> {
  schema: { parse(value: unknown): TInput }
  decodeForm: (formData: FormData) => Record<string, unknown>
  entity: string
  cacheModule: AdminCacheModule
  /** Singleton editor path, e.g. `/admin/profile`. */
  basePath: string
  save: (
    actor: Actor,
    input: TInput,
    expectedUpdatedAt: string
  ) => Promise<SingletonSaveOutcome<TDomain>>
}

/**
 * Shared save handler for `key="default"` singleton editors (`Profile`,
 * `Settings`). Reads the hidden `expectedUpdatedAt` revision token for CAS,
 * records CREATE vs UPDATE audit diffs, invalidates module + home cache tags,
 * and redirects back to the editor with a truthful one-shot `?saved=` flag.
 */
export function createSingletonActionHandlers<
  TInput,
  TDomain extends { key: string; status: Status },
>(config: SingletonActionHandlersConfig<TInput, TDomain>) {
  type FormState = ContentFormState<TDomain>
  const revalidatePaths = [
    config.basePath,
    "/admin",
    "/admin/audit",
    "/",
  ] as const

  async function saveAction(
    _prev: FormState,
    formData: FormData
  ): Promise<FormState> {
    const rawRevision = formData.get("expectedUpdatedAt")
    const expectedUpdatedAt = typeof rawRevision === "string" ? rawRevision : ""

    const result = await runAdminMutation<
      TInput,
      SingletonSaveOutcome<TDomain>
    >(config.decodeForm(formData), {
      schema: config.schema,
      entity: config.entity,
      action: "UPDATE",
      resolveAction: (outcome) => (outcome.created ? "CREATE" : "UPDATE"),
      cacheModule: config.cacheModule,
      revalidatePaths,
      getEntityId: (outcome) => outcome.after.key,
      getDiff: (outcome) => ({
        before: toAuditSnapshot(outcome.before),
        after: toAuditSnapshot(outcome.after),
      }),
      run: ({ actor, input }) => config.save(actor, input, expectedUpdatedAt),
    })

    if (!result.ok) return result
    const { created, before, after } = result.data
    const flag =
      after.status === "PUBLISHED" &&
      (created || before?.status !== "PUBLISHED")
        ? "published"
        : created
          ? "created"
          : "updated"
    redirect(`${config.basePath}?saved=${flag}`)
  }

  return { saveAction }
}
