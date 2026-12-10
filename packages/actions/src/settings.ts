"use server"

import {
  decodeSettingsForm,
  settingsInputSchema,
  type Settings,
} from "@workspace/schemas"
import { SETTINGS_ENTITY, saveSettings } from "@workspace/services"
import { createSingletonActionHandlers, type ContentFormState } from "./_server"

export type SettingsFormState = ContentFormState<Settings>

const handlers = createSingletonActionHandlers({
  schema: settingsInputSchema,
  decodeForm: decodeSettingsForm,
  entity: SETTINGS_ENTITY,
  cacheModule: "settings",
  basePath: "/admin/settings",
  save: (actor, input, expectedUpdatedAt) =>
    saveSettings(actor, input, expectedUpdatedAt),
})

export async function saveSettingsAction(
  prev: SettingsFormState,
  formData: FormData
): Promise<SettingsFormState> {
  return handlers.saveAction(prev, formData)
}
