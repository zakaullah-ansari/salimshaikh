import { getPrisma, Prisma, type PrismaClient } from "@workspace/db"
import {
  auditWriteSchema,
  type AuditAction,
  type AuditWriteInput,
} from "@workspace/schemas"

export type { AuditAction, AuditWriteInput }
export { auditWriteSchema }

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash|cookie|authorization/i
const MAX_DEPTH = 6

/**
 * Defense-in-depth: strip credentials, password hashes, and session tokens from
 * any before/after snapshot before persisting an append-only audit row.
 */
export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[truncated]"
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1))
  }
  if (value instanceof Date) return value.toISOString()
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        SENSITIVE_KEY_PATTERN.test(key)
          ? "[redacted]"
          : redactSensitive(entry, depth + 1),
      ])
    )
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value
  }
  return String(value)
}

function redactDiff(
  diff: AuditWriteInput["diff"]
): Prisma.InputJsonValue | null {
  if (!diff) return null
  return redactSensitive(diff) as Prisma.InputJsonValue
}

export interface AuditRepository {
  append(input: AuditWriteInput): Promise<void>
}

export function createPrismaAuditRepository(
  db: PrismaClient = getPrisma()
): AuditRepository {
  return {
    async append(input: AuditWriteInput): Promise<void> {
      const parsed = auditWriteSchema.parse(input)
      await db.auditLog.create({
        data: {
          actorId: parsed.actorId,
          actorEmail: parsed.actorEmail,
          action: parsed.action,
          entity: parsed.entity,
          entityId: parsed.entityId,
          diff: redactDiff(parsed.diff) ?? Prisma.JsonNull,
          correlationId: parsed.correlationId,
          ip: parsed.ip,
          userAgent: parsed.userAgent,
        },
      })
    },
  }
}

export async function appendAuditLog(
  input: AuditWriteInput,
  db: PrismaClient = getPrisma()
): Promise<void> {
  await createPrismaAuditRepository(db).append(input)
}
