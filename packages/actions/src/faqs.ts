"use server"

import {
  decodeFaqForm,
  faqInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Faq,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  FAQ_ENTITY,
  createFaq,
  createFaqStore,
  updateFaq,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type FaqFormState = ContentFormState<Faq>

const handlers = createContentActionHandlers({
  schema: faqInputSchema,
  decodeForm: decodeFaqForm,
  entity: FAQ_ENTITY,
  cacheModule: "faqs",
  basePath: "/admin/faqs",
  getStore: () => createFaqStore(),
  createItem: (actor, input) => createFaq(actor, input),
  updateItem: (actor, id, input) => updateFaq(actor, id, input),
})

export async function createFaqAction(
  prev: FaqFormState,
  formData: FormData
): Promise<FaqFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateFaqAction(
  prev: FaqFormState,
  formData: FormData
): Promise<FaqFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionFaqAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkFaqAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteFaqAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderFaqsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
