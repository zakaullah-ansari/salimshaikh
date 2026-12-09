"use server"

import {
  decodeExperienceForm,
  experienceInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Experience,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  EXPERIENCE_ENTITY,
  createExperience,
  createExperienceStore,
  updateExperience,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type ExperienceFormState = ContentFormState<Experience>

const handlers = createContentActionHandlers({
  schema: experienceInputSchema,
  decodeForm: decodeExperienceForm,
  entity: EXPERIENCE_ENTITY,
  cacheModule: "experience",
  basePath: "/admin/experience",
  publicPaths: ["/experience"],
  getStore: () => createExperienceStore(),
  createItem: (actor, input) => createExperience(actor, input),
  updateItem: (actor, id, input) => updateExperience(actor, id, input),
})

export async function createExperienceAction(
  prev: ExperienceFormState,
  formData: FormData
): Promise<ExperienceFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateExperienceAction(
  prev: ExperienceFormState,
  formData: FormData
): Promise<ExperienceFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionExperienceAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkExperienceAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteExperienceAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderExperiencesAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
