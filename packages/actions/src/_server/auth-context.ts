import { cache } from "react"
import { redirect } from "next/navigation"
import { getServerEnv, type Actor } from "@workspace/schemas"
import { assertAdmin, validateSession } from "@workspace/services"
import { readSessionToken, writeSessionCookie } from "./session-cookie"

export interface AuthContextOptions {
  /** Set cookies on 6h half-life rotation (Server Actions only). */
  rotate?: boolean
}

/**
 * Per-RSC-render memoization (keyed by primitive `rotate`, never object identity)
 * so `AdminLayout` + page guard share ONE DB session lookup per request.
 * In Server Actions React `cache` is a pass-through.
 */
const resolveSessionActor = cache(
  async (rotate: boolean): Promise<Actor | null> => {
    const rawToken = await readSessionToken()
    if (!rawToken) return null

    const env = getServerEnv()
    const result = await validateSession(rawToken, env.SESSION_SECRET, {
      rotate,
    })
    if (!result) return null

    if (result.rotatedRawToken && result.rotatedExpiresAt) {
      await writeSessionCookie(result.rotatedRawToken, result.rotatedExpiresAt)
    }

    return {
      id: result.admin.id,
      email: result.admin.email,
      role: result.admin.role,
    }
  }
)

export async function getOptionalAdmin(
  options: AuthContextOptions = { rotate: true }
): Promise<Actor | null> {
  return resolveSessionActor(options.rotate ?? true)
}

/** Mandatory in every authenticated Server Action. */
export async function requireAdmin(): Promise<Actor> {
  const actor = await getOptionalAdmin({ rotate: true })
  assertAdmin(actor)
  return actor
}

/**
 * Admin layout/page guard: RSC render cannot mutate cookies, so validation
 * skips rotation here (the next Server Action rotates) and redirects to login.
 */
export async function requireAdminOrRedirect(
  nextPath = "/admin"
): Promise<Actor> {
  const actor = await getOptionalAdmin({ rotate: false })
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`)
  }
  assertAdmin(actor)
  return actor
}
