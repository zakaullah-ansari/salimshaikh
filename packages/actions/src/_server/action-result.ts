import { flattenFieldErrors, type ActionResult } from "@workspace/schemas"
import { ServiceError } from "@workspace/services"
import type { ActionContext } from "./request-context"

/**
 * Converts thrown errors into UI-safe `ActionResult`s. Unexpected errors are
 * logged with full stack + correlation ID on the server; the UI receives only
 * a generic message and the correlation ID for support.
 */
export function toActionFailure(
  error: unknown,
  context: ActionContext
): ActionResult<never> {
  if (error instanceof ServiceError) {
    context.logger.warn("action.domain_rejected", {
      code: error.code,
      message: error.safeMessage,
    })
    const domainFieldErrors = error.fieldErrors
      ? Object.fromEntries(
          Object.entries(error.fieldErrors).map(([key, messages]) => [
            key,
            [...messages],
          ])
        )
      : undefined
    return {
      ok: false,
      error: error.safeMessage,
      correlationId: context.correlationId,
      ...(domainFieldErrors && Object.keys(domainFieldErrors).length > 0
        ? { fieldErrors: domainFieldErrors }
        : {}),
    }
  }

  const fieldErrors = flattenFieldErrors(error)
  if (fieldErrors) {
    return {
      ok: false,
      error: "Check the highlighted fields and try again.",
      correlationId: context.correlationId,
      fieldErrors,
    }
  }

  context.logger.error("action.unhandled_error", error)
  return {
    ok: false,
    error: "Something went wrong. Please try again.",
    correlationId: context.correlationId,
  }
}
