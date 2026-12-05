import { after } from "next/server"
import type { AuditWriteInput } from "@workspace/schemas"
import {
  ServiceError,
  appendAuditLog,
  normalizeEmail,
  sha256Hex,
} from "@workspace/services"
import type { ActionContext } from "./request-context"

/**
 * Fire-and-forget append-only audit write via Next's `after()`. Audit failures
 * are logged with the request's correlation ID and never break the mutation
 * response that already committed.
 */
export function scheduleAudit(
  context: ActionContext,
  input: Omit<AuditWriteInput, "correlationId" | "ip" | "userAgent">
): void {
  after(async () => {
    try {
      await appendAuditLog({
        ...input,
        correlationId: context.correlationId,
        ip: context.ip,
        userAgent: context.userAgent,
      })
    } catch (error) {
      context.logger.error("audit.append_failed", error, {
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
      })
    }
  })
}

/** Records credential failures with a hashed email (never raw PII/passwords). */
export function scheduleLoginFailedAudit(
  context: ActionContext,
  error: unknown,
  rawEmail: string
): void {
  if (!(error instanceof ServiceError) || error.code !== "UNAUTHORIZED") return
  scheduleAudit(context, {
    actorId: null,
    actorEmail: null,
    action: "LOGIN_FAILED",
    entity: "Admin",
    entityId: null,
    diff: {
      before: null,
      after: { emailHash: sha256Hex(normalizeEmail(rawEmail)) },
    },
  })
}
