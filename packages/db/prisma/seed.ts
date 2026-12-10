import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import argon2 from "argon2"
import { createPrismaClient, type PrismaClient } from "../src/client"
import { createPrismaSeedDb } from "../src/seed-prisma-adapter"
import {
  SEED_ARGON2ID_PARAMS,
  applySeedPlan,
  assertSeedSiteUrlForTarget,
  buildSeedPlan,
  parseAdminSeedInput,
  type SeedSummary,
} from "../src/seed-plan"

/**
 * Phase 6 Step 11 — idempotent verified-data seed.
 *
 * Sources `apps/web/data/profile.ts`, validates every record through the admin
 * `*InputSchema` contracts, inserts only missing baseline rows inside a single
 * advisory-locked transaction, and optionally bootstraps the single admin from
 * `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` / `ADMIN_SEED_NAME` without ever
 * resetting an existing admin's password.
 */

// Match `prisma.config.ts`: shell/CI env wins; otherwise load local env files
// from most app-specific to package-level without overwriting set keys.
const prismaDir = path.dirname(fileURLToPath(import.meta.url))
for (const relative of [
  "../../../apps/web/.env.local",
  "../../../.env.local",
  "../.env.local",
  "../.env",
]) {
  const envFile = path.resolve(prismaDir, relative)
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile)
  }
}

const OFFLINE_PLACEHOLDER =
  "postgresql://offline:offline@localhost:5432/offline"

function resolveConnectionString(
  env: Readonly<Record<string, string | undefined>>
): string {
  const candidate = env.DATABASE_URL?.trim() || env.DIRECT_URL?.trim() || ""
  if (
    !candidate ||
    !/^postgres(?:ql)?:\/\//i.test(candidate) ||
    candidate === OFFLINE_PLACEHOLDER
  ) {
    throw new Error(
      "[seed] DATABASE_URL (or DIRECT_URL) must be a live PostgreSQL connection string. Copy apps/web/.env.example to apps/web/.env.local."
    )
  }
  return candidate
}

async function hashSeedPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    ...SEED_ARGON2ID_PARAMS,
  })
}

export function formatSeedSummary(summary: SeedSummary): string[] {
  const lines = [
    `[seed] Profile: ${summary.profile}`,
    `[seed] Settings: ${summary.settings}`,
  ]
  for (const [label, entry] of [
    ["Publications", summary.publications],
    ["Specializations", summary.specializations],
    ["Teaching", summary.teaching],
    ["Education", summary.education],
    ["FAQs", summary.faqs],
  ] as const) {
    lines.push(
      `[seed] ${label}: ${entry.created} created, ${entry.skippedExisting} already present`
    )
  }
  lines.push(`[seed] Admin: ${summary.admin}`)
  lines.push(
    `[seed] Done (advisory lock acquired; ${summary.auditRowsWritten} audit rows written).`
  )
  return lines
}

export async function runSeed(
  env: Readonly<Record<string, string | undefined>> = process.env,
  client?: PrismaClient
): Promise<SeedSummary> {
  assertSeedSiteUrlForTarget(env)
  const plan = buildSeedPlan(undefined, {
    siteUrl: env.NEXT_PUBLIC_SITE_URL,
  })
  const admin = parseAdminSeedInput(env, plan.profile.name)
  const ownsClient = !client
  const db = client ?? createPrismaClient(resolveConnectionString(env))

  try {
    const summary = await applySeedPlan(createPrismaSeedDb(db), plan, {
      admin,
      hashPassword: hashSeedPassword,
    })
    for (const line of formatSeedSummary(summary)) {
      console.log(line)
    }
    return summary
  } finally {
    if (ownsClient) {
      await db.$disconnect()
    }
  }
}

const isDirectCliInvocation = (() => {
  const entry = process.argv[1]
  if (!entry) return false
  return path.resolve(entry) === fileURLToPath(import.meta.url)
})()

if (isDirectCliInvocation) {
  runSeed().catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Unknown seed failure"
    console.error(`[seed] Failed: ${message}`)
    process.exitCode = 1
  })
}
