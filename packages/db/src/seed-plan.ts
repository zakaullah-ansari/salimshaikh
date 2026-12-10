import {
  PROFILE_SINGLETON_KEY,
  SETTINGS_SINGLETON_KEY,
  createDefaultSettingsInput,
  educationInputSchema,
  faqInputSchema,
  profileInputSchema,
  publicationInputSchema,
  settingsInputSchema,
  siteUrlSchema,
  slugifyTitle,
  specializationInputSchema,
  teachingInputSchema,
  type EducationInput,
  type FaqInput,
  type ProfileInput,
  type PublicationInput,
  type SettingsInput,
  type SpecializationInput,
  type TeachingInput,
} from "@workspace/schemas"
import type { Prisma } from "./generated/prisma/client"
import * as verifiedBaseline from "../../../apps/web/data/profile"

/**
 * Phase 6 Step 11 — deterministic, non-destructive seed plan.
 *
 * `apps/web/data/profile.ts` is the single source of verified facts. Every
 * mapped record is validated by the same `@workspace/schemas` `*InputSchema`
 * used by admin forms before any SQL runs; nothing is fabricated here.
 */
export type PortfolioBaseline = typeof verifiedBaseline

export const DEFAULT_SEED_SITE_URL = "http://localhost:3000"

/**
 * Mirrors `@workspace/services` `ARGON2ID_PARAMS` (OWASP minimum). Kept local
 * because `@workspace/services` depends on `@workspace/db` (no import cycle);
 * `step11-seed.test.ts` asserts exact equality with `ARGON2ID_PARAMS`.
 */
export const SEED_ARGON2ID_PARAMS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const

function fnv1a32Signed(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash | 0
}

/** PostgreSQL advisory xact lock key (`"salim-seed"` FNV-1a 32-bit, signed). */
export const SEED_ADVISORY_LOCK_KEY = fnv1a32Signed("salim-seed")

export interface SeedOrderedItem<TInput> {
  /** Stable natural key from `data/profile.ts` (`id` / question / title). */
  key: string
  order: number
  input: TInput
}

export interface SeedPlan {
  profile: ProfileInput
  settings: SettingsInput
  publications: readonly SeedOrderedItem<PublicationInput>[]
  specializations: readonly SeedOrderedItem<SpecializationInput>[]
  teaching: readonly SeedOrderedItem<TeachingInput>[]
  education: readonly SeedOrderedItem<EducationInput>[]
  faqs: readonly SeedOrderedItem<FaqInput>[]
}

export function normalizeSeedSiteUrl(raw: string | undefined): string {
  const candidate = raw?.trim() || DEFAULT_SEED_SITE_URL
  const parsed = siteUrlSchema.parse(candidate)
  const trimmed = parsed.replace(/\/+$/, "")
  return trimmed || parsed
}

const LOOPBACK_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "host.docker.internal",
])

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return LOOPBACK_HOSTS.has(host) || host.endsWith(".localhost")
}

export class SeedSiteUrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SeedSiteUrlError"
  }
}

/**
 * The seed writes `settings.siteUrl` once (`upsertSingletonIfMissing`), and that
 * DB value outranks `NEXT_PUBLIC_SITE_URL` for canonicals, sitemap, robots and
 * OG URLs. Seeding a remote database with a loopback/http URL (e.g. one picked
 * up from `apps/web/.env.local`) would silently point every canonical at
 * `localhost` and is NOT fixed by re-seeding or redeploying — so refuse it.
 *
 * Local databases are always allowed. `SEED_ALLOW_LOCAL_SITE_URL=1` is the
 * explicit escape hatch for developing against a remote dev database.
 */
export function assertSeedSiteUrlForTarget(
  env: Readonly<Record<string, string | undefined>>
): void {
  const connection = env.DATABASE_URL?.trim() || env.DIRECT_URL?.trim() || ""
  let dbHost: string
  try {
    dbHost = new URL(connection).hostname
  } catch {
    // Missing/malformed connection strings are reported by the CLI's own guard.
    return
  }
  if (!dbHost || isLoopbackHost(dbHost)) return
  if (env.SEED_ALLOW_LOCAL_SITE_URL?.trim() === "1") return

  const raw = env.NEXT_PUBLIC_SITE_URL?.trim()
  const fix =
    "Export NEXT_PUBLIC_SITE_URL=https://<final-domain> before seeding a remote database " +
    "(or set SEED_ALLOW_LOCAL_SITE_URL=1 if this is intentionally a dev database)."
  if (!raw) {
    throw new SeedSiteUrlError(
      `[seed] NEXT_PUBLIC_SITE_URL is not set, so the site URL would default to ${DEFAULT_SEED_SITE_URL}. ${fix}`
    )
  }
  let site: URL
  try {
    site = new URL(raw)
  } catch {
    throw new SeedSiteUrlError(
      `[seed] NEXT_PUBLIC_SITE_URL is not a valid URL. ${fix}`
    )
  }
  if (site.protocol !== "https:" || isLoopbackHost(site.hostname)) {
    throw new SeedSiteUrlError(
      `[seed] NEXT_PUBLIC_SITE_URL (${site.origin}) is not a public https:// origin, but the database (${dbHost}) is remote. ${fix}`
    )
  }
}

function assertUnique(keys: readonly string[], label: string): void {
  const seen = new Set<string>()
  for (const key of keys) {
    if (seen.has(key)) {
      throw new Error(`[seed] Duplicate ${label} key in profile data: ${key}`)
    }
    seen.add(key)
  }
}

export function buildSeedPlan(
  source: PortfolioBaseline = verifiedBaseline,
  options: { siteUrl?: string } = {}
): SeedPlan {
  const { profile: p } = source
  const siteUrl = normalizeSeedSiteUrl(options.siteUrl)

  const profile = profileInputSchema.parse({
    name: p.name,
    title: p.role,
    department: p.department,
    departmentShort: p.departmentShort,
    institution: p.institution,
    institutionShort: p.institutionShort,
    affiliation: `${p.institution} — ${p.department}`,
    location: p.location,
    statusLabel: p.statusLabel,
    heroLine1: p.heroHeadlineLine1,
    heroLine2: p.heroHeadlineLine2,
    heroSummary: p.heroSummary,
    tagline: p.tagline,
    introduction: p.introduction,
    bio: p.bio.join("\n\n"),
    collaborationNote: p.collaborationNote,
    email: null,
    avatarMediaId: null,
    resumeMediaId: null,
    socials: source.socialLinks.map((link) => ({ ...link })),
    almaMaters: source.almaMaters.map((item) => ({ ...item })),
    affiliationStrip: source.affiliationStrip.map((item) => ({ ...item })),
    researchWorkflow: source.researchWorkflow.map((item) => ({ ...item })),
    processStandards: source.processStandards.map((item) => ({ ...item })),
    status: "PUBLISHED",
  })

  const settings = settingsInputSchema.parse({
    ...createDefaultSettingsInput(siteUrl),
    siteUrl,
  })

  const publications = source.publications.map((item, index) => ({
    key: item.id,
    order: index + 1,
    input: publicationInputSchema.parse({
      slug: slugifyTitle(item.id, 160),
      title: item.title,
      venue: item.venue,
      publisher: item.publisher ?? null,
      // Brief identifies journals / venues only; no book-chapter inference.
      type: "JOURNAL",
      year: item.year,
      authors: item.authors ? [...item.authors] : [],
      topics: [...item.topics],
      abstract: null,
      doi: null,
      url: null,
      scholarUrl: item.scholarUrl,
      isReview: item.isReview,
      publishedAt: null,
      status: "PUBLISHED",
    }),
  }))

  const specializations = source.researchAreas.map((area, index) => ({
    key: area.id,
    order: index + 1,
    input: specializationInputSchema.parse({
      slug: slugifyTitle(area.id, 160),
      eyebrow: area.eyebrow,
      title: area.title,
      description: area.description,
      icon: area.icon,
      visual: area.visual,
      tags: [...area.tags],
      wide: area.wide ?? false,
      flagship: area.flagship ?? false,
      status: "PUBLISHED",
    }),
  }))

  const teaching = source.courses.map((course, index) => ({
    key: course.id,
    order: index + 1,
    input: teachingInputSchema.parse({
      title: course.title,
      category: course.category,
      level: "UG",
      institution: p.institution,
      description: null,
      status: "PUBLISHED",
    }),
  }))

  const education = source.education.map((item, index) => ({
    key: item.id,
    order: index + 1,
    input: educationInputSchema.parse({
      degree: item.degree,
      field: item.field,
      institution: item.institution,
      year: item.year,
      awardedOn: item.awardedOn ?? null,
      thesis: item.thesis ?? null,
      isDoctorate: item.isDoctorate ?? false,
      status: "PUBLISHED",
    }),
  }))

  const faqs = source.faqs.map((item, index) => ({
    key: item.id,
    order: index + 1,
    input: faqInputSchema.parse({
      question: item.question,
      answer: item.answer,
      status: "PUBLISHED",
    }),
  }))

  assertUnique(
    publications.map((item) => item.input.slug),
    "publication slug"
  )
  assertUnique(
    specializations.map((item) => item.input.slug),
    "specialization slug"
  )
  assertUnique(
    teaching.map((item) => item.input.title.toLowerCase()),
    "course title"
  )
  assertUnique(
    education.map((item) =>
      [item.input.degree, item.input.institution, item.input.year]
        .join("|")
        .toLowerCase()
    ),
    "education credential"
  )
  assertUnique(
    faqs.map((item) => item.input.question.toLowerCase()),
    "FAQ question"
  )

  return {
    profile,
    settings,
    publications,
    specializations,
    teaching,
    education,
    faqs,
  }
}

// ── Admin bootstrap env parsing (names only in errors; never secret values) ──

export interface SeedAdminInput {
  email: string
  name: string
  password: string
}

export type AdminSeedEnvKey =
  "ADMIN_SEED_EMAIL" | "ADMIN_SEED_PASSWORD" | "ADMIN_SEED_NAME"

export class AdminSeedEnvError extends Error {
  readonly keys: readonly AdminSeedEnvKey[]

  constructor(keys: readonly AdminSeedEnvKey[], detail: string) {
    super(`[seed] Invalid admin bootstrap env: ${detail} (${keys.join(", ")})`)
    this.name = "AdminSeedEnvError"
    this.keys = keys
  }
}

/** Returns null when no ADMIN_SEED_* variable is set; validates all-or-none otherwise. */
export function parseAdminSeedInput(
  env: Readonly<Record<string, string | undefined>> = process.env,
  defaultName: string = verifiedBaseline.profile.name
): SeedAdminInput | null {
  const rawEmail = env.ADMIN_SEED_EMAIL?.trim() ?? ""
  const rawPassword = env.ADMIN_SEED_PASSWORD ?? ""
  const rawName = env.ADMIN_SEED_NAME?.trim() ?? ""

  if (!rawEmail && !rawPassword && !rawName) return null

  const email = rawEmail.toLowerCase()
  const emailValid =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
  const passwordValid = rawPassword.length >= 12 && rawPassword.length <= 128
  const name = rawName || defaultName.trim()

  if (!emailValid || !passwordValid || !name) {
    const keys: AdminSeedEnvKey[] = []
    if (!emailValid) keys.push("ADMIN_SEED_EMAIL")
    if (!passwordValid) keys.push("ADMIN_SEED_PASSWORD")
    if (!name) keys.push("ADMIN_SEED_NAME")
    throw new AdminSeedEnvError(
      keys,
      [
        !emailValid ? "valid email required" : null,
        !passwordValid ? "password must be 12–128 characters" : null,
        !name ? "name must not be empty" : null,
      ]
        .filter(Boolean)
        .join("; ")
    )
  }

  return { email, name, password: rawPassword }
}

// ── Idempotent, non-destructive executor ─────────────────────────────────────

export type SeedPasswordHasher = (plainPassword: string) => Promise<string>

export interface SeedSingletonDelegate {
  findUnique(args: { where: { key: string } }): Promise<{ key: string } | null>
  create(args: { data: Record<string, unknown> }): Promise<{ key: string }>
}

export interface SeedCollectionDelegate<TRow extends object> {
  findMany(args?: { select?: Record<string, true> }): Promise<TRow[]>
  createMany(args: {
    data: Record<string, unknown>[]
    skipDuplicates?: boolean
  }): Promise<{ count: number }>
}

export interface SeedAdminDelegate {
  findUnique(args: { where: { email: string } }): Promise<{ id: string } | null>
  create(args: {
    data: { email: string; name: string; passwordHash: string }
  }): Promise<{ id: string }>
  count(): Promise<number>
}

export interface SeedTxClient {
  $executeRaw(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<number>
  profile: SeedSingletonDelegate
  settings: SeedSingletonDelegate
  admin: SeedAdminDelegate
  publication: SeedCollectionDelegate<{ slug: string; title: string }>
  specialization: SeedCollectionDelegate<{ slug: string; title: string }>
  teaching: SeedCollectionDelegate<{ title: string }>
  education: SeedCollectionDelegate<{
    degree: string
    institution: string
    year: string
  }>
  faq: SeedCollectionDelegate<{ question: string }>
}

export interface SeedDbClient {
  $transaction<T>(run: (tx: SeedTxClient) => Promise<T>): Promise<T>
}

export interface SeedEntitySummary {
  created: number
  skippedExisting: number
}

export type SeedAdminStatus =
  | "created"
  | "existing-password-unchanged"
  | "skipped-existing-admins"
  | "skipped-no-env"

export interface SeedSummary {
  profile: "created" | "existing"
  settings: "created" | "existing"
  publications: SeedEntitySummary
  specializations: SeedEntitySummary
  teaching: SeedEntitySummary
  education: SeedEntitySummary
  faqs: SeedEntitySummary
  admin: SeedAdminStatus
  lockAcquired: boolean
  auditRowsWritten: 0
}

function fold(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase()
}

function profileWriteData(
  input: ProfileInput
): Prisma.ProfileUncheckedCreateInput {
  return {
    key: PROFILE_SINGLETON_KEY,
    name: input.name,
    title: input.title,
    department: input.department,
    departmentShort: input.departmentShort,
    institution: input.institution,
    institutionShort: input.institutionShort,
    affiliation: input.affiliation,
    location: input.location || null,
    statusLabel: input.statusLabel || null,
    heroLine1: input.heroLine1 || null,
    heroLine2: input.heroLine2 || null,
    heroSummary: input.heroSummary || null,
    tagline: input.tagline,
    introduction: input.introduction || null,
    bio: input.bio,
    collaborationNote: input.collaborationNote || null,
    email: input.email || null,
    avatarMediaId: null,
    resumeMediaId: null,
    socials: input.socials,
    almaMaters: input.almaMaters,
    affiliationStrip: input.affiliationStrip,
    researchWorkflow: input.researchWorkflow,
    processStandards: input.processStandards,
    status: input.status,
    order: 0,
  }
}

function settingsWriteData(
  input: SettingsInput
): Prisma.SettingsUncheckedCreateInput {
  return {
    key: SETTINGS_SINGLETON_KEY,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    ogImageMediaId: null,
    siteUrl: normalizeSeedSiteUrl(input.siteUrl),
    analyticsId: input.analyticsId || null,
    status: "PUBLISHED",
    order: 0,
  }
}

async function upsertSingletonIfMissing(
  delegate: SeedSingletonDelegate,
  data: Record<string, unknown>
): Promise<"created" | "existing"> {
  const existing = await delegate.findUnique({
    where: { key: PROFILE_SINGLETON_KEY },
  })
  if (existing) return "existing"
  await delegate.create({ data })
  return "created"
}

async function insertMissing<TInput, TRow extends object>({
  delegate,
  items,
  existingSelect,
  toData,
  isPresent,
  skipDuplicates = false,
}: {
  delegate: SeedCollectionDelegate<TRow>
  items: readonly SeedOrderedItem<TInput>[]
  existingSelect: Record<string, true>
  toData: (item: SeedOrderedItem<TInput>) => Record<string, unknown>
  isPresent: (
    item: SeedOrderedItem<TInput>,
    existing: readonly TRow[]
  ) => boolean
  skipDuplicates?: boolean
}): Promise<SeedEntitySummary> {
  const existing = await delegate.findMany({ select: existingSelect })
  const missing = items.filter((item) => !isPresent(item, existing))
  if (missing.length === 0) {
    return { created: 0, skippedExisting: items.length }
  }
  const result = await delegate.createMany({
    data: missing.map(toData),
    ...(skipDuplicates ? { skipDuplicates: true } : {}),
  })
  return {
    created: result.count,
    skippedExisting: items.length - result.count,
  }
}

/**
 * Applies `plan` inside ONE short in-memory transaction guarded by a Postgres
 * transaction-scoped advisory lock so concurrent CLI invocations serialize.
 *
 * Non-destructive guarantees:
 * - Existing `Profile` / `Settings` singletons are never overwritten.
 * - Existing rows (including DRAFT, ARCHIVED, and soft-deleted rows) are matched
 *   by slug OR normalized title / natural key and skipped — re-running never
 *   duplicates admin-created items or resurrects soft-deleted baseline items.
 * - Existing admin password hashes are never reset on re-run.
 * - No `audit_logs` rows are written (operational CLI seed, not a session action).
 */
export async function applySeedPlan(
  db: SeedDbClient,
  plan: SeedPlan,
  options: {
    admin?: SeedAdminInput | null
    hashPassword: SeedPasswordHasher
  }
): Promise<SeedSummary> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SEED_ADVISORY_LOCK_KEY})`

    const profile = await upsertSingletonIfMissing(
      tx.profile,
      profileWriteData(plan.profile)
    )
    const settings = await upsertSingletonIfMissing(
      tx.settings,
      settingsWriteData(plan.settings)
    )

    const publications = await insertMissing({
      delegate: tx.publication,
      items: plan.publications,
      existingSelect: { slug: true, title: true },
      skipDuplicates: true,
      isPresent: (item, existing) =>
        existing.some(
          (row) =>
            row.slug === item.input.slug ||
            fold(row.title) === fold(item.input.title)
        ),
      toData: ({ order, input }) =>
        ({
          ...input,
          order,
        }) satisfies Prisma.PublicationCreateManyInput,
    })

    const specializations = await insertMissing({
      delegate: tx.specialization,
      items: plan.specializations,
      existingSelect: { slug: true, title: true },
      skipDuplicates: true,
      isPresent: (item, existing) =>
        existing.some(
          (row) =>
            row.slug === item.input.slug ||
            fold(row.title) === fold(item.input.title)
        ),
      toData: ({ order, input }) =>
        ({
          ...input,
          order,
        }) satisfies Prisma.SpecializationCreateManyInput,
    })

    const teaching = await insertMissing({
      delegate: tx.teaching,
      items: plan.teaching,
      existingSelect: { title: true },
      isPresent: (item, existing) =>
        existing.some((row) => fold(row.title) === fold(item.input.title)),
      toData: ({ order, input }) =>
        ({
          ...input,
          order,
        }) satisfies Prisma.TeachingCreateManyInput,
    })

    const education = await insertMissing({
      delegate: tx.education,
      items: plan.education,
      existingSelect: { degree: true, institution: true, year: true },
      isPresent: (item, existing) =>
        existing.some(
          (row) =>
            fold(row.degree) === fold(item.input.degree) &&
            fold(row.institution) === fold(item.input.institution) &&
            fold(row.year) === fold(item.input.year)
        ),
      toData: ({ order, input }) =>
        ({
          ...input,
          order,
        }) satisfies Prisma.EducationCreateManyInput,
    })

    const faqs = await insertMissing({
      delegate: tx.faq,
      items: plan.faqs,
      existingSelect: { question: true },
      isPresent: (item, existing) =>
        existing.some(
          (row) => fold(row.question) === fold(item.input.question)
        ),
      toData: ({ order, input }) =>
        ({ ...input, order }) satisfies Prisma.FaqCreateManyInput,
    })

    let admin: SeedAdminStatus
    if (options.admin) {
      const existing = await tx.admin.findUnique({
        where: { email: options.admin.email },
      })
      if (existing) {
        admin = "existing-password-unchanged"
      } else {
        const passwordHash = await options.hashPassword(options.admin.password)
        await tx.admin.create({
          data: {
            email: options.admin.email,
            name: options.admin.name,
            passwordHash,
          },
        })
        admin = "created"
      }
    } else {
      const adminCount = await tx.admin.count()
      admin = adminCount > 0 ? "skipped-existing-admins" : "skipped-no-env"
    }

    return {
      profile,
      settings,
      publications,
      specializations,
      teaching,
      education,
      faqs,
      admin,
      lockAcquired: true,
      auditRowsWritten: 0,
    }
  })
}
