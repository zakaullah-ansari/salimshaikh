"use server"

import {
  decodeProfileForm,
  profileInputSchema,
  type Profile,
} from "@workspace/schemas"
import { PROFILE_ENTITY, saveProfile } from "@workspace/services"
import { createSingletonActionHandlers, type ContentFormState } from "./_server"

export type ProfileFormState = ContentFormState<Profile>

const handlers = createSingletonActionHandlers({
  schema: profileInputSchema,
  decodeForm: decodeProfileForm,
  entity: PROFILE_ENTITY,
  cacheModule: "profile",
  basePath: "/admin/profile",
  save: (actor, input, expectedUpdatedAt) =>
    saveProfile(actor, input, expectedUpdatedAt),
})

export async function saveProfileAction(
  prev: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  return handlers.saveAction(prev, formData)
}
