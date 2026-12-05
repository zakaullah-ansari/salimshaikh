"use server"

import { redirect } from "next/navigation"
import {
  decodePublicationForm,
  entityIdInputSchema,
  publicationInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Publication,
  type PublicationInput,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  PUBLICATION_ENTITY,
  createPublication,
  createPublicationRepository,
  getPublicationForAdmin,
  updatePublication,
} from "@workspace/services"
import {
  runAdminBulkAction,
  runAdminHardDeleteAction,
  runAdminMutation,
  runAdminReorderAction,
  runAdminTransitionAction,
  toAuditSnapshot,
} from "./_server"
import { getActionContext } from "./_server/request-context"
import { toActionFailure } from "./_server/action-result"

export type PublicationFormState = ActionResult<Publication> | null

const REVALIDATE_PATHS = ["/admin/publications", "/admin"] as const

export async function createPublicationAction(
  _prev: PublicationFormState,
  formData: FormData
): Promise<PublicationFormState> {
  const result = await runAdminMutation<PublicationInput, Publication>(
    decodePublicationForm(formData),
    {
      schema: publicationInputSchema,
      entity: PUBLICATION_ENTITY,
      action: "CREATE",
      cacheModule: "publications",
      revalidatePaths: REVALIDATE_PATHS,
      getEntityId: (publication) => publication.id,
      getDiff: (publication) => ({
        before: null,
        after: toAuditSnapshot(publication),
      }),
      run: ({ actor, input }) => createPublication(actor, input),
    }
  )
  if (!result.ok) return result
  redirect("/admin/publications")
}

export async function updatePublicationAction(
  _prev: PublicationFormState,
  formData: FormData
): Promise<PublicationFormState> {
  const context = await getActionContext()
  const parsedId = entityIdInputSchema.safeParse({ id: formData.get("id") })
  if (!parsedId.success) {
    return toActionFailure(parsedId.error, context)
  }
  const { id } = parsedId.data

  let beforeSnapshot: Record<string, unknown> | null = null
  const result = await runAdminMutation<PublicationInput, Publication>(
    decodePublicationForm(formData),
    {
      schema: publicationInputSchema,
      entity: PUBLICATION_ENTITY,
      action: "UPDATE",
      cacheModule: "publications",
      revalidatePaths: REVALIDATE_PATHS,
      getEntityId: (publication) => publication.id,
      getDiff: (publication) => ({
        before: beforeSnapshot,
        after: toAuditSnapshot(publication),
      }),
      run: async ({ actor, input }) => {
        beforeSnapshot = toAuditSnapshot(
          await getPublicationForAdmin(actor, id)
        )
        return updatePublication(actor, id, input)
      },
    }
  )
  if (!result.ok) return result
  redirect("/admin/publications")
}

export async function transitionPublicationAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return runAdminTransitionAction(input, {
    entity: PUBLICATION_ENTITY,
    entityLabel: "Publication",
    cacheModule: "publications",
    revalidatePaths: REVALIDATE_PATHS,
    repo: createPublicationRepository(),
  })
}

export async function bulkPublicationAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return runAdminBulkAction(input, {
    entity: PUBLICATION_ENTITY,
    cacheModule: "publications",
    revalidatePaths: REVALIDATE_PATHS,
    repo: createPublicationRepository(),
  })
}

export async function hardDeletePublicationAction(
  _prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return runAdminHardDeleteAction(
    {
      id: formData.get("id"),
      confirmTitle: formData.get("confirmTitle"),
    },
    {
      entity: PUBLICATION_ENTITY,
      entityLabel: "Publication",
      cacheModule: "publications",
      revalidatePaths: REVALIDATE_PATHS,
      repo: createPublicationRepository(),
    }
  )
}

export async function reorderPublicationsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return runAdminReorderAction(input, {
    entity: PUBLICATION_ENTITY,
    cacheModule: "publications",
    revalidatePaths: REVALIDATE_PATHS,
    repo: createPublicationRepository(),
  })
}
