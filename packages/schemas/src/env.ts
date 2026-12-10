import { z } from "zod"

/** Structural env map: accepts `process.env` and partial test/config maps. */
export type EnvSource = Readonly<Record<string, string | undefined>>

/**
 * Core server-only environment contract (DB, sessions, rate limit, site URL).
 * Validated lazily on first runtime access so `next build` without local secrets
 * does not crash at import time, while any live auth/DB/rate-limit call fails fast
 * with the exact missing variable names (never values).
 *
 * Cloudflare R2 is intentionally decoupled from core auth/CRUD: its keys are
 * accepted here as optional opaque strings so `strictObject` still recognizes
 * them, while ALL R2 format/bucket validation lives in `r2EnvSchema` below.
 * Login, content editing, and media browsing/alt-text/reference inspection work
 * before R2 is configured; presign/confirm/delete fail closed via `parseR2Env`
 * and `unconfiguredR2EnvKeys` (variable NAMES only, never values).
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
  /** Optional until media uploads are enabled; validated by `r2EnvSchema`. */
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
  /** Optional S3-compatible endpoint override (defaults to Cloudflare R2). */
  R2_ENDPOINT: z.string().optional(),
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

export function parseServerEnv(source: EnvSource = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: source.NODE_ENV,
    DATABASE_URL: source.DATABASE_URL,
    DIRECT_URL: source.DIRECT_URL,
    SESSION_SECRET: source.SESSION_SECRET,
    R2_ACCOUNT_ID: source.R2_ACCOUNT_ID || undefined,
    R2_ACCESS_KEY_ID: source.R2_ACCESS_KEY_ID || undefined,
    R2_SECRET_ACCESS_KEY: source.R2_SECRET_ACCESS_KEY || undefined,
    R2_BUCKET: source.R2_BUCKET || undefined,
    R2_PUBLIC_URL: source.R2_PUBLIC_URL || undefined,
    R2_ENDPOINT: source.R2_ENDPOINT || undefined,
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

/** Fail-fast accessor for core server runtime modules (auth, DB, rate limit). */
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

/**
 * Standalone R2 credential group: `/admin/media` stays usable (browse, edit alt,
 * inspect references) when uploads are not configured yet, while presign/confirm
 * fail fast with missing variable NAMES only (never secret values).
 */
export const R2_ENV_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_URL",
] as const

export const r2EnvSchema = z.strictObject({
  R2_ACCOUNT_ID: z.string().trim().min(1),
  R2_ACCESS_KEY_ID: z.string().trim().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET: z
    .string()
    .trim()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/, "Invalid R2 bucket name"),
  R2_PUBLIC_URL: z.url(),
  R2_ENDPOINT: z.url().optional(),
})
export type R2Env = z.infer<typeof r2EnvSchema>

export function missingR2EnvKeys(source: EnvSource = process.env): string[] {
  return R2_ENV_KEYS.filter((key) => {
    const value = source[key]
    if (!value || (key !== "R2_SECRET_ACCESS_KEY" && !value.trim())) return true
    return false
  })
}

export function parseR2Env(source: EnvSource = process.env): R2Env | null {
  const parsed = r2EnvSchema.safeParse({
    R2_ACCOUNT_ID: source.R2_ACCOUNT_ID || undefined,
    R2_ACCESS_KEY_ID: source.R2_ACCESS_KEY_ID || undefined,
    R2_SECRET_ACCESS_KEY: source.R2_SECRET_ACCESS_KEY || undefined,
    R2_BUCKET: source.R2_BUCKET || undefined,
    R2_PUBLIC_URL: source.R2_PUBLIC_URL || undefined,
    R2_ENDPOINT: source.R2_ENDPOINT || undefined,
  })
  return parsed.success ? parsed.data : null
}

/** Missing OR format-invalid R2 variable NAMES only (never values). */
export function unconfiguredR2EnvKeys(
  source: EnvSource = process.env
): string[] {
  const missing = missingR2EnvKeys(source)
  if (missing.length > 0) return missing
  if (parseR2Env(source)) return []
  const raw: Record<string, unknown> = {
    R2_ACCOUNT_ID: source.R2_ACCOUNT_ID || undefined,
    R2_ACCESS_KEY_ID: source.R2_ACCESS_KEY_ID || undefined,
    R2_SECRET_ACCESS_KEY: source.R2_SECRET_ACCESS_KEY || undefined,
    R2_BUCKET: source.R2_BUCKET || undefined,
    R2_PUBLIC_URL: source.R2_PUBLIC_URL || undefined,
    R2_ENDPOINT: source.R2_ENDPOINT || undefined,
  }
  const parsed = r2EnvSchema.safeParse(raw)
  if (parsed.success) return []
  const keys = new Set<string>()
  for (const issue of parsed.error.issues) {
    const key = issue.path[0]
    keys.add(typeof key === "string" ? key : "R2_BUCKET")
  }
  return [...keys]
}
