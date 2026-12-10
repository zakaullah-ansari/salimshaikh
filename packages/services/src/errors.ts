import type { Actor } from "@workspace/schemas"

export type ServiceErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "INTERNAL"

/**
 * Domain error with a UI-safe message. Internal causes stay on `cause` and are
 * only ever written to correlation-ID server logs, never serialized to clients.
 */
export class ServiceError extends Error {
  readonly code: ServiceErrorCode
  readonly safeMessage: string
  /** Optional per-field UI errors (e.g. unique-slug conflict on `slug`). */
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>

  constructor(
    code: ServiceErrorCode,
    safeMessage: string,
    options?: {
      cause?: unknown
      fieldErrors?: Readonly<Record<string, readonly string[]>>
    }
  ) {
    super(
      safeMessage,
      options?.cause === undefined ? undefined : { cause: options.cause }
    )
    this.name = "ServiceError"
    this.code = code
    this.safeMessage = safeMessage
    this.fieldErrors = options?.fieldErrors
  }
}

/** Mandatory guard at the top of every authenticated service method. */
export function assertAdmin(
  actor: Actor | null | undefined
): asserts actor is Actor {
  if (!actor) {
    throw new ServiceError("UNAUTHORIZED", "You must be signed in to continue.")
  }
  if (actor.role !== "ADMIN") {
    throw new ServiceError(
      "FORBIDDEN",
      "You do not have permission to perform this action."
    )
  }
}
