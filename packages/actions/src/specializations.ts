"use server"

import {
  decodeSpecializationForm,
  specializationInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Specialization,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  SPECIALIZATION_ENTITY,
  createSpecialization,
  createSpecializationStore,
  updateSpecialization,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type SpecializationFormState = ContentFormState<Specialization>

const handlers = createContentActionHandlers({
  schema: specializationInputSchema,
  decodeForm: decodeSpecializationForm,
  entity: SPECIALIZATION_ENTITY,
  cacheModule: "specializations",
  basePath: "/admin/specializations",
  getStore: () => createSpecializationStore(),
  createItem: (actor, input) => createSpecialization(actor, input),
  updateItem: (actor, id, input) => updateSpecialization(actor, id, input),
})

export async function createSpecializationAction(
  prev: SpecializationFormState,
  formData: FormData
): Promise<SpecializationFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateSpecializationAction(
  prev: SpecializationFormState,
  formData: FormData
): Promise<SpecializationFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionSpecializationAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkSpecializationAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteSpecializationAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderSpecializationsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
