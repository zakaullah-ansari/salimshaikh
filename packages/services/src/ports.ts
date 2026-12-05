export interface RateLimitResult {
  success: boolean
}

/**
 * Outbound rate-limiting port (implemented in `@workspace/actions/server` by
 * Upstash). Implementations MUST fail closed (`success: false`) on outage or
 * timeout — services never depend on Redis/HTTP SDKs directly.
 */
export interface RateLimitPort {
  limit(identifier: string): Promise<RateLimitResult>
}

export interface Clock {
  now(): Date
}

export const systemClock: Clock = {
  now: () => new Date(),
}
