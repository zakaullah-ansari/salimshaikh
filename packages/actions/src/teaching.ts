"use server"

import {
  decodeTeachingForm,
  teachingInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Teaching,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  TEACHING_ENTITY,
  createTeaching,
  createTeachingStore,
  updateTeaching,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type TeachingFormState = ContentFormState<Teaching>

const handlers = createContentActionHandlers({
  schema: teachingInputSchema,
  decodeForm: decodeTeachingForm,
  entity: TEACHING_ENTITY,
  cacheModule: "teaching",
  basePath: "/admin/teaching",
  getStore: () => createTeachingStore(),
  createItem: (actor, input) => createTeaching(actor, input),
  updateItem: (actor, id, input) => updateTeaching(actor, id, input),
})

export async function createTeachingAction(
  prev: TeachingFormState,
  formData: FormData
): Promise<TeachingFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateTeachingAction(
  prev: TeachingFormState,
  formData: FormData
): Promise<TeachingFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionTeachingAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkTeachingAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteTeachingAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderTeachingAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
