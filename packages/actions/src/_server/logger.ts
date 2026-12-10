import { redactSensitive } from "@workspace/services"

export type LogLevel = "info" | "warn" | "error"

export interface Logger {
  correlationId: string
  info(event: string, meta?: Record<string, unknown>): void
  warn(event: string, meta?: Record<string, unknown>): void
  error(event: string, error?: unknown, meta?: Record<string, unknown>): void
}

function serializeError(error: unknown): Record<string, unknown> | undefined {
  if (!error) return undefined
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack }
  }
  return { message: String(error) }
}

/**
 * Structured single-line JSON logger. Every entry carries a correlation ID and
 * passes through `redactSensitive` so secrets/tokens never reach log drains.
 */
export function createLogger(correlationId: string): Logger {
  const write = (
    level: LogLevel,
    event: string,
    payload: Record<string, unknown>
  ) => {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      correlationId,
      event,
      ...(redactSensitive(payload) as Record<string, unknown>),
    })
    if (level === "error") console.error(line)
    else if (level === "warn") console.warn(line)
    else console.info(line)
  }

  return {
    correlationId,
    info: (event, meta = {}) => write("info", event, meta),
    warn: (event, meta = {}) => write("warn", event, meta),
    error: (event, error, meta = {}) =>
      write("error", event, { ...meta, error: serializeError(error) }),
  }
}
