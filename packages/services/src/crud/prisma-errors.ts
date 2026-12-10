import { ServiceError } from "../errors"

interface PrismaLikeError {
  code: string
  meta?: Record<string, unknown>
}

function isPrismaLikeError(error: unknown): error is PrismaLikeError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    /^P\d{4}$/.test((error as { code: string }).code)
  )
}

function extractTargetFields(
  meta: Record<string, unknown> | undefined
): string[] {
  if (!meta) return []
  const target = meta.target
  if (Array.isArray(target)) {
    return target.filter((value): value is string => typeof value === "string")
  }
  if (typeof target === "string") {
    // Driver adapters sometimes report index names like `Publication_slug_key`.
    const keyMatch = target.match(/_([a-zA-Z0-9_]+)_key$/)
    if (keyMatch?.[1]) return keyMatch[1].split("_")
    return [target]
  }
  return []
}

const DEFAULT_UNIQUE_MESSAGES: Record<string, string> = {
  slug: "This slug is already in use. Choose a different slug.",
  key: "A record with this key already exists.",
}

export interface PrismaWriteErrorOptions {
  entityLabel?: string
  /** Field-specific messages for P2002 unique violations. */
  uniqueMessages?: Record<string, string>
  /** Message for P2003 foreign-key constraint failures. */
  foreignKeyMessage?: string
}

/**
 * Translates Prisma write errors into domain `ServiceError`s while keeping raw
 * Prisma internals on `cause` (logged server-side only). Non-Prisma errors are
 * rethrown untouched.
 */
export function mapPrismaWriteError(
  error: unknown,
  options: PrismaWriteErrorOptions = {}
): never {
  if (!isPrismaLikeError(error)) {
    throw error
  }

  const entityLabel = options.entityLabel ?? "record"
  const meta =
    typeof error.meta === "object" && error.meta !== null
      ? error.meta
      : undefined

  if (error.code === "P2002") {
    const fields = extractTargetFields(meta)
    const messages = { ...DEFAULT_UNIQUE_MESSAGES, ...options.uniqueMessages }
    const fieldErrors: Record<string, string[]> = {}
    for (const field of fields) {
      fieldErrors[field] = [
        messages[field] ?? `Another ${entityLabel} already uses this ${field}.`,
      ]
    }
    const firstMessage =
      fields.length > 0
        ? fieldErrors[fields[0]!]![0]!
        : `Another ${entityLabel} with these unique values already exists.`
    throw new ServiceError("CONFLICT", firstMessage, {
      cause: error,
      ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
    })
  }

  if (error.code === "P2003") {
    throw new ServiceError(
      "CONFLICT",
      options.foreignKeyMessage ??
        `This ${entityLabel} is still referenced by another record and cannot be deleted.`,
      { cause: error }
    )
  }

  if (error.code === "P2025") {
    throw new ServiceError(
      "NOT_FOUND",
      `${entityLabel.charAt(0).toUpperCase()}${entityLabel.slice(1)} not found. It may have been deleted already.`,
      { cause: error }
    )
  }

  throw error
}
