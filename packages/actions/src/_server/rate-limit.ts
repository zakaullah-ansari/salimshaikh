import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { getServerEnv } from "@workspace/schemas"
import type { RateLimitPort, RateLimitResult } from "@workspace/services"
import type { Logger } from "./logger"

const LIMITER_TIMEOUT_MS = 3_000

interface RateLimiterGlobal {
  loginRatelimit?: Ratelimit
}

const globalForLimiter = globalThis as typeof globalThis & RateLimiterGlobal

function getUpstashLoginLimiter(): Ratelimit {
  if (globalForLimiter.loginRatelimit) return globalForLimiter.loginRatelimit

  const env = getServerEnv()
  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
    enableTelemetry: false,
  })

  // `timeout: 0` disables the SDK's fail-OPEN timeout; we enforce fail-closed
  // ourselves below. `ephemeralCache: false` keeps zero limiter state in memory.
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, "15 m"),
    prefix: "portfolio:login",
    ephemeralCache: false,
    analytics: false,
    enableTelemetry: false,
    timeout: 0,
  })

  globalForLimiter.loginRatelimit = limiter
  return limiter
}

export function createLoginRateLimiter(logger: Logger): RateLimitPort {
  return {
    async limit(identifier: string): Promise<RateLimitResult> {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const limiter = getUpstashLoginLimiter()
        const timeout = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error("Upstash rate limit timed out")),
            LIMITER_TIMEOUT_MS
          )
        })
        const result = await Promise.race([limiter.limit(identifier), timeout])
        return { success: result.success }
      } catch (error) {
        // Fail closed on any Redis outage, DNS failure, or timeout.
        logger.error("ratelimit.unavailable", error)
        return { success: false }
      } finally {
        if (timer) clearTimeout(timer)
      }
    },
  }
}
