"use server"

import { redirect } from "next/navigation"
import type { ActionResult } from "@workspace/schemas"
import { authenticateFromForm } from "../_server/authenticate-form"
import { safeAdminRedirect } from "../_server"

export type LoginFormState = ActionResult<undefined> | null

export async function loginAction(
  _prev: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const failure = await authenticateFromForm(formData)
  if (failure) return failure
  const next = formData.get("next")
  redirect(safeAdminRedirect(typeof next === "string" ? next : null))
}
