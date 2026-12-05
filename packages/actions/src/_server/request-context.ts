import { isIP } from "node:net"
import { randomUUID } from "node:crypto"
import { headers } from "next/headers"
import type { RequestContext } from "@workspace/schemas"
import { createLogger, type Logger } from "./logger"

export interface ActionContext extends RequestContext {
  logger: Logger
}

function firstValidIp(raw: string | null): string | null {
  if (!raw) return null
  for (const part of raw.split(",")) {
    const candidate = part.trim()
    if (isIP(candidate)) return candidate.slice(0, 64)
  }
  return null
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * Extracts safe request metadata from `next/headers`. On Vercel, `x-real-ip`
 * is set by the edge from the actual TCP peer; `x-forwarded-for` is the
 * fallback so spoofed leading entries are not trusted when `x-real-ip` exists.
 */
export async function getActionContext(): Promise<ActionContext> {
  const headerList = await headers()
  const incomingCorrelation = headerList.get("x-correlation-id")
  const correlationId =
    incomingCorrelation && UUID_PATTERN.test(incomingCorrelation)
      ? incomingCorrelation
      : randomUUID()

  const ip =
    firstValidIp(headerList.get("x-real-ip")) ??
    firstValidIp(headerList.get("x-forwarded-for"))

  const userAgent = headerList.get("user-agent")?.slice(0, 512) ?? null

  return {
    ip,
    userAgent,
    correlationId,
    logger: createLogger(correlationId),
  }
}

/** Safe internal admin redirect target (blocks `//evil.com` and off-path URLs). */
export function safeAdminRedirect(next: string | null | undefined): string {
  if (
    next &&
    next.startsWith("/admin") &&
    !next.startsWith("//") &&
    !next.includes("\\")
  ) {
    return next
  }
  return "/admin"
}
