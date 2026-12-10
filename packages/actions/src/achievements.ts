"use server"

import {
  decodeAchievementForm,
  achievementInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Achievement,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  ACHIEVEMENT_ENTITY,
  createAchievement,
  createAchievementStore,
  updateAchievement,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type AchievementFormState = ContentFormState<Achievement>

const handlers = createContentActionHandlers({
  schema: achievementInputSchema,
  decodeForm: decodeAchievementForm,
  entity: ACHIEVEMENT_ENTITY,
  cacheModule: "achievements",
  basePath: "/admin/achievements",
  publicPaths: ["/achievements"],
  getStore: () => createAchievementStore(),
  createItem: (actor, input) => createAchievement(actor, input),
  updateItem: (actor, id, input) => updateAchievement(actor, id, input),
})

export async function createAchievementAction(
  prev: AchievementFormState,
  formData: FormData
): Promise<AchievementFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateAchievementAction(
  prev: AchievementFormState,
  formData: FormData
): Promise<AchievementFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionAchievementAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkAchievementAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteAchievementAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderAchievementsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
