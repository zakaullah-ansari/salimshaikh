import "server-only"

import { PHASE_PRODUCTION_BUILD } from "next/constants"
import { unstable_cache } from "next/cache"
import { getPrisma, type PrismaClient } from "@workspace/db"
import {
  ALL_CACHE_TAGS,
  CACHE_TAGS,
  IMAGE_MIME_TYPES,
  RESUME_MIME_TYPE,
  cacheTagsForModule,
  type Publication,
} from "@workspace/schemas"
import {
  buildPublicMediaUrl,
  getPublicProfile,
  getPublicSettings,
  listPublicAchievements,
  listPublicArticles,
  listPublicBlogs,
  listPublicCertifications,
  listPublicEducation,
  listPublicExperiences,
  listPublicFaqs,
  listPublicPublications,
  listPublicSpecializations,
  listPublicTeaching,
} from "@workspace/services"

import {
  createBaselineHome,
  mergePublicHome,
  safeMediaUrl,
  serializeRowDates,
  type HomeSnapshotInput,
  type IsoSerialized,
  type PublicAchievementView,
  type PublicArticleDetail,
  type PublicArticleSummary,
  type PublicBlogDetail,
  type PublicBlogSummary,
  type PublicCertificationView,
  type PublicExperienceView,
  type PublicHomeView,
  type PublicImageRef,
  type PublicMediaRef,
} from "./view-model"

/**
 * Phase 6 Step 11 — cached public selectors (`cacheComponents: false` build).
 *
 * Why `unstable_cache` + JSON DTOs:
 * - Next 16.4.6 serializes cached values with `JSON.stringify` / `JSON.parse`.
 *   Every selector converts top-level `Date` fields to ISO strings BEFORE the
 *   value enters the cache, so cache misses and hits return identical shapes.
 * - Tags match `CACHE_TAGS` exactly, so Server Action `updateTag(tag)` expires
 *   both the module entry and `public:home` immediately on admin writes.
 * - `next build` never queries Postgres (avoids baking build-time outages or
 *   empty PGlite state into `.next/cache`). At runtime, errors are thrown out
 *   of `unstable_cache` (never cached) and caught here to render the verified
 *   static baseline; background revalidations retain the last good value.
 * - TTL is a safety net for out-of-band CLI seeds / direct SQL; admin writes
 *   always invalidate on demand via `updateTag`.
 */
export const PUBLIC_CACHE_VERSION = "step11-v1"
export const PUBLIC_REVALIDATE_SECONDS = 300

const IMAGE_MIMES: ReadonlySet<string> = new Set(IMAGE_MIME_TYPES)

type EnvLike = Record<string, string | undefined>

interface MediaLookupRow {
  id: string
  key: string
  mime: string
  url: string
  alt: string
  width: number | null
  height: number | null
  deletedAt: Date | null
}

/** Structural subset of `PrismaClient` used by public loaders (unit-testable). */
export type PublicReadDb = Pick<
  PrismaClient,
  | "profile"
  | "settings"
  | "publication"
  | "specialization"
  | "teaching"
  | "education"
  | "faq"
  | "article"
  | "blog"
  | "achievement"
  | "certification"
  | "experience"
  | "media"
>

export function hasPreloadedPrismaClient(
  scope: typeof globalThis = globalThis
): boolean {
  return Boolean(
    (scope as typeof globalThis & { prismaClient?: unknown }).prismaClient
  )
}

/**
 * Accepts real `postgres(s)://` URLs only and rejects Prisma's documented
 * offline placeholder (`offline:offline@…/offline`) without logging secrets.
 */
export function isLiveDatabaseUrl(raw: string | undefined): boolean {
  const value = raw?.trim()
  if (!value) return false
  try {
    const url = new URL(value)
    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      return false
    }
    if (!url.hostname) return false
    const database = url.pathname.replace(/^\/+/, "")
    if (
      decodeURIComponent(url.username) === "offline" &&
      database === "offline"
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

export function canQueryPublicDatabase(
  env: EnvLike = process.env,
  preloaded: boolean = hasPreloadedPrismaClient()
): boolean {
  if (env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return false
  return (
    preloaded ||
    isLiveDatabaseUrl(env.DATABASE_URL) ||
    isLiveDatabaseUrl(env.DIRECT_URL)
  )
}

function resolveMediaUrl(
  media: Pick<MediaLookupRow, "key" | "url">,
  r2PublicUrl: string | undefined
): string | null {
  if (r2PublicUrl?.trim() && media.key.trim()) {
    try {
      return safeMediaUrl(buildPublicMediaUrl(r2PublicUrl.trim(), media.key))
    } catch {
      // Fall back to the stored URL if R2_PUBLIC_URL is malformed/non-https.
    }
  }
  return safeMediaUrl(media.url)
}

/** Active image rows only; derives current URL from `R2_PUBLIC_URL` when set. */
export function toPublicImage(
  media: MediaLookupRow | null | undefined,
  r2PublicUrl: string | undefined,
  fallbackAlt: string
): PublicImageRef | null {
  if (!media || media.deletedAt || !IMAGE_MIMES.has(media.mime)) return null
  const url = resolveMediaUrl(media, r2PublicUrl)
  if (!url) return null
  return {
    url,
    alt: media.alt.trim() || fallbackAlt,
    width: media.width,
    height: media.height,
  }
}

/** Active image or PDF attachment with its media id (covers, certificates). */
export function toPublicMediaRef(
  media: MediaLookupRow | null | undefined,
  r2PublicUrl: string | undefined,
  fallbackAlt: string,
  allowPdf = true
): PublicMediaRef | null {
  if (!media || media.deletedAt) return null
  const isImage = IMAGE_MIMES.has(media.mime)
  if (!isImage && !(allowPdf && media.mime === RESUME_MIME_TYPE)) return null
  const url = resolveMediaUrl(media, r2PublicUrl)
  if (!url) return null
  return {
    id: media.id,
    mime: media.mime,
    url,
    alt: media.alt.trim() || fallbackAlt,
    width: media.width,
    height: media.height,
  }
}

/** Active PDF rows only (mirrors `getPublicProfile` gating + fresh R2 base). */
export function toPublicResumeUrl(
  media: Pick<MediaLookupRow, "key" | "mime" | "url" | "deletedAt"> | null,
  r2PublicUrl: string | undefined
): string | null {
  if (!media || media.deletedAt || media.mime !== RESUME_MIME_TYPE) return null
  return resolveMediaUrl(media, r2PublicUrl)
}

const MEDIA_SELECT = {
  id: true,
  key: true,
  mime: true,
  url: true,
  alt: true,
  width: true,
  height: true,
  deletedAt: true,
} as const

async function findActiveMedia(
  db: Pick<PrismaClient, "media">,
  id: string | null | undefined
): Promise<MediaLookupRow | null> {
  if (!id) return null
  return db.media.findFirst({
    where: { id, deletedAt: null },
    select: MEDIA_SELECT,
  })
}

function safeErrorLabel(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as Error & { code?: unknown }).code
    return typeof code === "string" && /^P\d{4}$/.test(code)
      ? `${error.name} (${code})`
      : error.name
  }
  return "UnknownError"
}

/** Logs error class / Prisma code only — never connection strings or secrets. */
export function logPublicFallback(scope: string, error: unknown): void {
  console.warn(
    `[public-data] ${scope}: using verified static baseline (${safeErrorLabel(error)})`
  )
}

function serialize<T extends Record<string, unknown>>(
  row: T
): IsoSerialized<T> {
  // `unstable_cache` JSON round-trips values; normalize Dates up front.
  return JSON.parse(JSON.stringify(serializeRowDates(row))) as IsoSerialized<T>
}

/** Loads all homepage data in one parallel fan-out; throws on DB failure. */
export async function loadHomeSnapshotUncached(
  db: PublicReadDb,
  env: EnvLike = process.env
): Promise<HomeSnapshotInput> {
  const prismaDb = db as PrismaClient
  const r2PublicUrl = env.R2_PUBLIC_URL?.trim() || undefined

  const [
    profile,
    settings,
    publications,
    specializations,
    teaching,
    education,
    faqs,
    publicationCount,
    specializationCount,
    teachingCount,
    educationCount,
    faqCount,
  ] = await Promise.all([
    getPublicProfile(prismaDb),
    getPublicSettings(prismaDb),
    listPublicPublications({}, prismaDb),
    listPublicSpecializations(prismaDb),
    listPublicTeaching(prismaDb),
    listPublicEducation(prismaDb),
    listPublicFaqs(prismaDb),
    db.publication.count(),
    db.specialization.count(),
    db.teaching.count(),
    db.education.count(),
    db.faq.count(),
  ])

  const [avatarMedia, resumeMedia, ogMedia] = await Promise.all([
    findActiveMedia(prismaDb, profile?.avatarMediaId),
    profile?.resumeMediaId
      ? findActiveMedia(prismaDb, profile.resumeMediaId)
      : Promise.resolve(null),
    findActiveMedia(prismaDb, settings?.ogImageMediaId),
  ])

  let serializedProfile: IsoSerialized<NonNullable<typeof profile>> | null =
    profile ? serialize(profile) : null
  if (serializedProfile && profile?.resumeMediaId) {
    // If a linked resume was trashed/changed mime, `getPublicProfile` already
    // nulls `resumeUrl`; only override when `resumeMedia` is still an active PDF.
    const gatedResume = toPublicResumeUrl(resumeMedia, r2PublicUrl)
    if (serializedProfile.resumeUrl && !gatedResume) {
      serializedProfile = { ...serializedProfile, resumeUrl: null }
    } else if (gatedResume) {
      serializedProfile = { ...serializedProfile, resumeUrl: gatedResume }
    }
  }

  return {
    profile: {
      record: serializedProfile,
      avatar: profile
        ? toPublicImage(avatarMedia, r2PublicUrl, `${profile.name} portrait`)
        : null,
    },
    settings: {
      record: settings ? serialize(settings) : null,
      ogImage: settings
        ? toPublicImage(ogMedia, r2PublicUrl, settings.seoTitle)
        : null,
    },
    publications: {
      rows: publications.map(serialize),
      totalRows: publicationCount,
    },
    specializations: {
      rows: specializations.map(serialize),
      totalRows: specializationCount,
    },
    teaching: {
      rows: teaching.map(serialize),
      totalRows: teachingCount,
    },
    education: {
      rows: education.map(serialize),
      totalRows: educationCount,
    },
    faqs: {
      rows: faqs.map(serialize),
      totalRows: faqCount,
    },
  }
}

const HOME_CACHE_TAGS = [...new Set([...ALL_CACHE_TAGS])]

function createCachedHomeLoader(env: EnvLike = process.env) {
  const r2PublicUrl = env.R2_PUBLIC_URL?.trim() ?? ""
  return unstable_cache(
    async (): Promise<HomeSnapshotInput> =>
      loadHomeSnapshotUncached(getPrisma(), {
        R2_PUBLIC_URL: r2PublicUrl || undefined,
      }),
    [PUBLIC_CACHE_VERSION, "public:home", r2PublicUrl],
    { tags: HOME_CACHE_TAGS, revalidate: PUBLIC_REVALIDATE_SECONDS }
  )
}

/**
 * Single entry point for `(public)/layout.tsx` and `(public)/page.tsx`.
 * Both share the same `unstable_cache` entry (one DB fan-out per TTL/invalidation).
 */
export async function getPublicHome(
  env: EnvLike = process.env
): Promise<PublicHomeView> {
  const fallbackSiteUrl = env.NEXT_PUBLIC_SITE_URL
  if (!canQueryPublicDatabase(env)) {
    return createBaselineHome(fallbackSiteUrl)
  }
  try {
    const snapshot = await createCachedHomeLoader(env)()
    return mergePublicHome(snapshot, { fallbackSiteUrl })
  } catch (error) {
    logPublicFallback("home", error)
    return createBaselineHome(fallbackSiteUrl)
  }
}

// ── Granular cached selectors (reused by filtered / future public routes) ────

const PROFILE_HOMEPAGE_TAGS = [
  ...cacheTagsForModule("profile"),
  CACHE_TAGS.media,
]
const SETTINGS_HOMEPAGE_TAGS = [
  ...cacheTagsForModule("settings"),
  CACHE_TAGS.media,
]

function createCachedSingletons(env: EnvLike = process.env) {
  const r2PublicUrl = env.R2_PUBLIC_URL?.trim() ?? ""
  const profileLoader = unstable_cache(
    async () => {
      const db = getPrisma()
      const profile = await getPublicProfile(db)
      if (!profile) return { record: null, avatar: null }
      const [avatarMedia, resumeMedia] = await Promise.all([
        findActiveMedia(db, profile.avatarMediaId),
        findActiveMedia(db, profile.resumeMediaId),
      ])
      let record = serialize(profile)
      if (profile.resumeMediaId) {
        const gated = toPublicResumeUrl(resumeMedia, r2PublicUrl || undefined)
        record = { ...record, resumeUrl: record.resumeUrl ? gated : null }
      }
      return {
        record,
        avatar: toPublicImage(
          avatarMedia,
          r2PublicUrl || undefined,
          `${profile.name} portrait`
        ),
      }
    },
    [PUBLIC_CACHE_VERSION, "public:profile", r2PublicUrl],
    { tags: PROFILE_HOMEPAGE_TAGS, revalidate: PUBLIC_REVALIDATE_SECONDS }
  )
  const settingsLoader = unstable_cache(
    async () => {
      const db = getPrisma()
      const settings = await getPublicSettings(db)
      if (!settings) return { record: null, ogImage: null }
      const ogMedia = await findActiveMedia(db, settings.ogImageMediaId)
      return {
        record: serialize(settings),
        ogImage: toPublicImage(
          ogMedia,
          r2PublicUrl || undefined,
          settings.seoTitle
        ),
      }
    },
    [PUBLIC_CACHE_VERSION, "public:settings", r2PublicUrl],
    { tags: SETTINGS_HOMEPAGE_TAGS, revalidate: PUBLIC_REVALIDATE_SECONDS }
  )
  return { profileLoader, settingsLoader }
}

async function guard<T>(
  label: string,
  fallback: T,
  run: () => Promise<T>,
  env: EnvLike = process.env
): Promise<T> {
  if (!canQueryPublicDatabase(env)) return fallback
  try {
    return await run()
  } catch (error) {
    logPublicFallback(label, error)
    return fallback
  }
}

const simpleCollectionLoaders = {
  specializations: unstable_cache(
    async () => (await listPublicSpecializations()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:specializations"],
    {
      tags: [...cacheTagsForModule("specializations")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
  teaching: unstable_cache(
    async () => (await listPublicTeaching()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:teaching"],
    {
      tags: [...cacheTagsForModule("teaching")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
  education: unstable_cache(
    async () => (await listPublicEducation()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:education"],
    {
      tags: [...cacheTagsForModule("education")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
  faqs: unstable_cache(
    async () => (await listPublicFaqs()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:faqs"],
    {
      tags: [...cacheTagsForModule("faqs")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
  achievements: unstable_cache(
    async (): Promise<PublicAchievementView[]> =>
      (await listPublicAchievements()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:achievements"],
    {
      tags: [...cacheTagsForModule("achievements")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
  experience: unstable_cache(
    async (): Promise<PublicExperienceView[]> =>
      (await listPublicExperiences()).map(serialize),
    [PUBLIC_CACHE_VERSION, "public:experience"],
    {
      tags: [...cacheTagsForModule("experience")],
      revalidate: PUBLIC_REVALIDATE_SECONDS,
    }
  ),
}

const cachedPublications = unstable_cache(
  async (type: Publication["type"] | "", topic: string) =>
    (
      await listPublicPublications({
        ...(type ? { type } : {}),
        ...(topic ? { topic } : {}),
      })
    ).map(serialize),
  [PUBLIC_CACHE_VERSION, "public:publications"],
  {
    tags: [...cacheTagsForModule("publications")],
    revalidate: PUBLIC_REVALIDATE_SECONDS,
  }
)

function createCachedMediaCollections(env: EnvLike = process.env) {
  const r2PublicUrl = env.R2_PUBLIC_URL?.trim() ?? ""
  const base = r2PublicUrl || undefined
  return {
    articles: unstable_cache(
      async (): Promise<PublicArticleSummary[]> => {
        const db = getPrisma()
        const rows = await listPublicArticles(db)
        return Promise.all(
          rows.map(async (row) => {
            const {
              coverMediaId: _coverMediaId,
              content: _content,
              ...rest
            } = serialize(row)
            const media = await findActiveMedia(db, row.coverMediaId)
            return {
              ...rest,
              cover: toPublicMediaRef(media, base, row.title, false),
            }
          })
        )
      },
      [PUBLIC_CACHE_VERSION, "public:articles", r2PublicUrl],
      {
        tags: [...cacheTagsForModule("articles"), CACHE_TAGS.media],
        revalidate: PUBLIC_REVALIDATE_SECONDS,
      }
    ),
    blogs: unstable_cache(
      async (): Promise<PublicBlogSummary[]> => {
        const db = getPrisma()
        const rows = await listPublicBlogs(db)
        return Promise.all(
          rows.map(async (row) => {
            const {
              coverMediaId: _coverMediaId,
              content: _content,
              ...rest
            } = serialize(row)
            const media = await findActiveMedia(db, row.coverMediaId)
            return {
              ...rest,
              cover: toPublicMediaRef(media, base, row.title, false),
            }
          })
        )
      },
      [PUBLIC_CACHE_VERSION, "public:blogs", r2PublicUrl],
      {
        tags: [...cacheTagsForModule("blogs"), CACHE_TAGS.media],
        revalidate: PUBLIC_REVALIDATE_SECONDS,
      }
    ),
    certifications: unstable_cache(
      async (): Promise<PublicCertificationView[]> => {
        const db = getPrisma()
        const rows = await listPublicCertifications(db)
        return Promise.all(
          rows.map(async (row) => {
            const { mediaId: _mediaId, ...rest } = serialize(row)
            const media = await findActiveMedia(db, row.mediaId)
            return {
              ...rest,
              media: toPublicMediaRef(media, base, row.title),
            }
          })
        )
      },
      [PUBLIC_CACHE_VERSION, "public:certifications", r2PublicUrl],
      {
        tags: [...cacheTagsForModule("certifications"), CACHE_TAGS.media],
        revalidate: PUBLIC_REVALIDATE_SECONDS,
      }
    ),
  }
}

export function getCachedPublicProfile(env: EnvLike = process.env) {
  return guard(
    "profile",
    { record: null, avatar: null } as HomeSnapshotInput["profile"],
    () => createCachedSingletons(env).profileLoader(),
    env
  )
}

export function getCachedPublicSettings(env: EnvLike = process.env) {
  return guard(
    "settings",
    { record: null, ogImage: null } as HomeSnapshotInput["settings"],
    () => createCachedSingletons(env).settingsLoader(),
    env
  )
}

export function getCachedPublicPublications(
  options: { type?: Publication["type"]; topic?: string } = {},
  env: EnvLike = process.env
) {
  const type = options.type ?? ""
  const topic = options.topic?.trim() ?? ""
  return guard("publications", [], () => cachedPublications(type, topic), env)
}

export function getCachedPublicSpecializations(env: EnvLike = process.env) {
  return guard(
    "specializations",
    [],
    () => simpleCollectionLoaders.specializations(),
    env
  )
}

export function getCachedPublicTeaching(env: EnvLike = process.env) {
  return guard("teaching", [], () => simpleCollectionLoaders.teaching(), env)
}

export function getCachedPublicEducation(env: EnvLike = process.env) {
  return guard("education", [], () => simpleCollectionLoaders.education(), env)
}

export function getCachedPublicFaqs(env: EnvLike = process.env) {
  return guard("faqs", [], () => simpleCollectionLoaders.faqs(), env)
}

export function getCachedPublicAchievements(env: EnvLike = process.env) {
  return guard(
    "achievements",
    [],
    () => simpleCollectionLoaders.achievements(),
    env
  )
}

export function getCachedPublicExperiences(env: EnvLike = process.env) {
  return guard(
    "experience",
    [],
    () => simpleCollectionLoaders.experience(),
    env
  )
}

export function getCachedPublicArticles(env: EnvLike = process.env) {
  return guard(
    "articles",
    [],
    () => createCachedMediaCollections(env).articles(),
    env
  )
}

export function getCachedPublicBlogs(env: EnvLike = process.env) {
  return guard(
    "blogs",
    [],
    () => createCachedMediaCollections(env).blogs(),
    env
  )
}

export function getCachedPublicCertifications(env: EnvLike = process.env) {
  return guard(
    "certifications",
    [],
    () => createCachedMediaCollections(env).certifications(),
    env
  )
}

// ── Step 12 — slug-keyed detail selectors (drafts/trashed rows never match) ──

function createCachedWritingDetailLoaders(env: EnvLike = process.env) {
  const r2PublicUrl = env.R2_PUBLIC_URL?.trim() ?? ""
  const base = r2PublicUrl || undefined
  return {
    article: unstable_cache(
      async (slug: string): Promise<PublicArticleDetail | null> => {
        const db = getPrisma()
        const row = await db.article.findFirst({
          where: { slug, status: "PUBLISHED", deletedAt: null },
        })
        if (!row) return null
        const { coverMediaId: _coverMediaId, ...rest } = serialize(row)
        const media = await findActiveMedia(db, row.coverMediaId)
        return { ...rest, cover: toPublicImage(media, base, row.title) }
      },
      [PUBLIC_CACHE_VERSION, "public:article:detail", r2PublicUrl],
      {
        tags: [...cacheTagsForModule("articles"), CACHE_TAGS.media],
        revalidate: PUBLIC_REVALIDATE_SECONDS,
      }
    ),
    blog: unstable_cache(
      async (slug: string): Promise<PublicBlogDetail | null> => {
        const db = getPrisma()
        const row = await db.blog.findFirst({
          where: { slug, status: "PUBLISHED", deletedAt: null },
        })
        if (!row) return null
        const { coverMediaId: _coverMediaId, ...rest } = serialize(row)
        const media = await findActiveMedia(db, row.coverMediaId)
        return { ...rest, cover: toPublicImage(media, base, row.title) }
      },
      [PUBLIC_CACHE_VERSION, "public:blog:detail", r2PublicUrl],
      {
        tags: [...cacheTagsForModule("blogs"), CACHE_TAGS.media],
        revalidate: PUBLIC_REVALIDATE_SECONDS,
      }
    ),
  }
}

/** Full published article by slug; null for drafts/trashed/unknown slugs. */
export function getCachedPublicArticleBySlug(
  slug: string,
  env: EnvLike = process.env
) {
  return guard(
    "article:detail",
    null as PublicArticleDetail | null,
    () => createCachedWritingDetailLoaders(env).article(slug),
    env
  )
}

/** Full published blog post by slug; null for drafts/trashed/unknown slugs. */
export function getCachedPublicBlogBySlug(
  slug: string,
  env: EnvLike = process.env
) {
  return guard(
    "blog:detail",
    null as PublicBlogDetail | null,
    () => createCachedWritingDetailLoaders(env).blog(slug),
    env
  )
}
