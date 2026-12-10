"use server"

import {
  decodeEducationForm,
  educationInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Education,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  EDUCATION_ENTITY,
  createEducation,
  createEducationStore,
  updateEducation,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type EducationFormState = ContentFormState<Education>

const handlers = createContentActionHandlers({
  schema: educationInputSchema,
  decodeForm: decodeEducationForm,
  entity: EDUCATION_ENTITY,
  cacheModule: "education",
  basePath: "/admin/education",
  getStore: () => createEducationStore(),
  createItem: (actor, input) => createEducation(actor, input),
  updateItem: (actor, id, input) => updateEducation(actor, id, input),
})

export async function createEducationAction(
  prev: EducationFormState,
  formData: FormData
): Promise<EducationFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateEducationAction(
  prev: EducationFormState,
  formData: FormData
): Promise<EducationFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionEducationAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkEducationAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteEducationAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderEducationAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
