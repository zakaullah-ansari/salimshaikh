"use server"

import {
  decodePublicationForm,
  publicationInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Publication,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  PUBLICATION_ENTITY,
  createPublication,
  createPublicationStore,
  updatePublication,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type PublicationFormState = ContentFormState<Publication>

const handlers = createContentActionHandlers({
  schema: publicationInputSchema,
  decodeForm: decodePublicationForm,
  entity: PUBLICATION_ENTITY,
  cacheModule: "publications",
  basePath: "/admin/publications",
  getStore: () => createPublicationStore(),
  createItem: (actor, input) => createPublication(actor, input),
  updateItem: (actor, id, input) => updatePublication(actor, id, input),
})

export async function createPublicationAction(
  prev: PublicationFormState,
  formData: FormData
): Promise<PublicationFormState> {
  return handlers.createAction(prev, formData)
}

export async function updatePublicationAction(
  prev: PublicationFormState,
  formData: FormData
): Promise<PublicationFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionPublicationAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkPublicationAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeletePublicationAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderPublicationsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
