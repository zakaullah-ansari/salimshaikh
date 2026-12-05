import { z } from "zod"

/**
 * Server-only environment contract.
 * Validated lazily on first runtime access so `next build` without local secrets
 * does not crash at import time, while any live auth/DB/upload call fails fast
 * with the exact missing variable names (never values).
 */
export const serverEnvSchema = z.strictObject({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .optional()
    .default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .startsWith(
      "postgres",
      "DATABASE_URL must be a PostgreSQL connection string"
    ),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL is required")
    .startsWith(
      "postgres",
      "DIRECT_URL must be a PostgreSQL connection string"
    ),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters"),
  R2_ACCOUNT_ID: z.string().min(1, "R2_ACCOUNT_ID is required"),
  R2_ACCESS_KEY_ID: z.string().min(1, "R2_ACCESS_KEY_ID is required"),
  R2_SECRET_ACCESS_KEY: z.string().min(1, "R2_SECRET_ACCESS_KEY is required"),
  R2_BUCKET: z.string().min(1, "R2_BUCKET is required"),
  R2_PUBLIC_URL: z.url("R2_PUBLIC_URL must be a valid URL"),
  UPSTASH_REDIS_REST_URL: z.url("UPSTASH_REDIS_REST_URL must be a valid URL"),
  UPSTASH_REDIS_REST_TOKEN: z
    .string()
    .min(1, "UPSTASH_REDIS_REST_TOKEN is required"),
  NEXT_PUBLIC_SITE_URL: z.url("NEXT_PUBLIC_SITE_URL must be a valid URL"),
  /** Used only by `pnpm --filter @workspace/db seed` to bootstrap the single admin. */
  ADMIN_SEED_EMAIL: z.email().optional(),
  ADMIN_SEED_PASSWORD: z.string().min(12).optional(),
  ADMIN_SEED_NAME: z.string().min(1).optional(),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

export const publicEnvSchema = z.strictObject({
  NEXT_PUBLIC_SITE_URL: z.url("NEXT_PUBLIC_SITE_URL must be a valid URL"),
})
export type PublicEnv = z.infer<typeof publicEnvSchema>

export class EnvValidationError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super(
      `Invalid server environment configuration:\n${issues
        .map((issue) => `  - ${issue}`)
        .join("\n")}\nSee apps/web/.env.example.`
    )
    this.name = "EnvValidationError"
    this.issues = issues
  }
}

export function parseServerEnv(
  source: NodeJS.ProcessEnv = process.env
): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: source.NODE_ENV,
    DATABASE_URL: source.DATABASE_URL,
    DIRECT_URL: source.DIRECT_URL,
    SESSION_SECRET: source.SESSION_SECRET,
    R2_ACCOUNT_ID: source.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: source.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: source.R2_SECRET_ACCESS_KEY,
    R2_BUCKET: source.R2_BUCKET,
    R2_PUBLIC_URL: source.R2_PUBLIC_URL,
    UPSTASH_REDIS_REST_URL: source.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: source.UPSTASH_REDIS_REST_TOKEN,
    NEXT_PUBLIC_SITE_URL: source.NEXT_PUBLIC_SITE_URL,
    ADMIN_SEED_EMAIL: source.ADMIN_SEED_EMAIL,
    ADMIN_SEED_PASSWORD: source.ADMIN_SEED_PASSWORD,
    ADMIN_SEED_NAME: source.ADMIN_SEED_NAME,
  })

  if (!parsed.success) {
    throw new EnvValidationError(
      parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`
      )
    )
  }

  return parsed.data
}

let cachedServerEnv: ServerEnv | undefined

/** Fail-fast accessor for server runtime modules (auth, DB, R2, rate limit). */
export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv()
  }
  return cachedServerEnv
}

/** Test-only reset hook (never imported by app code). */
export function resetServerEnvCache(): void {
  cachedServerEnv = undefined
}
