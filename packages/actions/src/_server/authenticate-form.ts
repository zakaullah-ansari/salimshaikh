import { getServerEnv, loginInputSchema } from "@workspace/schemas"
import { loginWithPassword } from "@workspace/services"
import { toActionFailure } from "./action-result"
import { scheduleAudit, scheduleLoginFailedAudit } from "./audit"
import { createLoginRateLimiter } from "./rate-limit"
import { getActionContext } from "./request-context"
import { writeSessionCookie } from "./session-cookie"
import type { LoginFormState } from "../auth/login"

export async function authenticateFromForm(
  formData: FormData
): Promise<LoginFormState> {
  const ctx = await getActionContext()
  try {
    const input = loginInputSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    })
    const { admin, session } = await loginWithPassword(input, ctx, {
      rateLimiter: createLoginRateLimiter(ctx.logger),
      sessionSecret: getServerEnv().SESSION_SECRET,
    })
    await writeSessionCookie(session.rawToken, session.expiresAt)
    scheduleAudit(ctx, {
      actorId: admin.id,
      actorEmail: admin.email,
      action: "LOGIN",
      entity: "Admin",
      entityId: admin.id,
    })
    ctx.logger.info("auth.login_succeeded", { adminId: admin.id })
    return null
  } catch (error) {
    scheduleLoginFailedAudit(ctx, error, String(formData.get("email") ?? ""))
    return toActionFailure(error, ctx)
  }
}
