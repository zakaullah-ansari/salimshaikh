"use server"

import { redirect } from "next/navigation"
import { signOutCurrentSession } from "../_server/sign-out"

export async function logoutAction(): Promise<void> {
  await signOutCurrentSession()
  redirect("/login")
}
