import { cookies } from "next/headers"
import { SESSION_COOKIE_NAME } from "@workspace/services"

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    // Host-only cookie: deliberately no `domain` attribute.
  }
}

export async function readSessionToken(): Promise<string | undefined> {
  const jar = await cookies()
  return jar.get(SESSION_COOKIE_NAME)?.value
}

/** Callable only in Server Actions / Route Handlers (never during RSC render). */
export async function writeSessionCookie(
  rawToken: string,
  expiresAt: Date
): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE_NAME, rawToken, {
    ...baseCookieOptions(),
    expires: expiresAt,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE_NAME, "", {
    ...baseCookieOptions(),
    expires: new Date(0),
    maxAge: 0,
  })
}
