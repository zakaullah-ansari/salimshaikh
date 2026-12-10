import { getServerEnv } from "@workspace/schemas"
import { revokeSession } from "@workspace/services"
import { scheduleAudit } from "./audit"
import { getOptionalAdmin } from "./auth-context"
import { getActionContext } from "./request-context"
import { clearSessionCookie, readSessionToken } from "./session-cookie"

export async function signOutCurrentSession(): Promise<void> {
  const ctx = await getActionContext()
  const env = getServerEnv()
  const [actor, rawToken] = await Promise.all([
    getOptionalAdmin({ rotate: false }),
    readSessionToken(),
  ])
  await revokeSession(rawToken, env.SESSION_SECRET)
  await clearSessionCookie()
  if (actor) {
    scheduleAudit(ctx, {
      actorId: actor.id,
      actorEmail: actor.email,
      action: "LOGOUT",
      entity: "Admin",
      entityId: actor.id,
    })
  }
  ctx.logger.info("auth.logged_out", { adminId: actor?.id ?? null })
}
