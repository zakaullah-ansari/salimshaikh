import {
  createDefaultSettingsInput,
  siteUrlSchema,
  socialLinkSchema,
  type Achievement,
  type Article,
  type Blog,
  type Certification,
  type Education as EducationRecord,
  type Experience,
  type Faq as FaqRecord,
  type Profile as ProfileRecord,
  type Publication as PublicationRecord,
  type Settings as SettingsRecord,
  type Specialization as SpecializationRecord,
  type Teaching as TeachingRecord,
} from "@workspace/schemas"
import {
  academicStats,
  affiliationStrip as staticAffiliationStrip,
  almaMaters as staticAlmaMaters,
  courses as staticCourses,
  education as staticEducation,
  faqs as staticFaqs,
  linkedInLink as staticLinkedInLink,
  navigation,
  processStandards as staticProcessStandards,
  profile as staticProfile,
  publicationFilters as staticPublicationFilters,
  publications as staticPublications,
  researchAreas as staticResearchAreas,
  researchWorkflow as staticResearchWorkflow,
  scholarLink as staticScholarLink,
  socialLinks as staticSocialLinks,
  type AffiliationMark,
  type AlmaMaterBadge,
  type Course,
  type Education,
  type FaqItem,
  type NavItem,
  type ProcessStandardBlock,
  type Publication,
  type PublicationFilter,
  type ResearchArea,
  type SocialLink,
  type WorkflowStep,
} from "../../data/profile"

/**
 * Phase 6 Step 11 — pure, JSON-safe public view models.
 *
 * Uses relative imports only (no `next/*`, no `@workspace/db`, no `@/` alias)
 * so unit tests in `@workspace/services` and client/server components consume
 * the exact same types without pulling server-only code into client bundles.
 */

export type IsoSerialized<T> = {
  [K in keyof T]: T[K] extends Date
    ? string
    : T[K] extends Date | null
      ? string | null
      : T[K]
}

export function serializeRowDates<T extends Record<string, unknown>>(
  row: T
): IsoSerialized<T> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString() : value,
    ])
  ) as IsoSerialized<T>
}

export interface PublicImageRef {
  url: string
  alt: string
  width: number | null
  height: number | null
}

export interface PublicProfileView {
  name: string
  monogram: string
  role: string
  /** Compact role label for the sticky navbar (`HoD` when head of department). */
  roleShort: string
  departmentShort: string
  department: string
  institution: string
  institutionShort: string
  affiliation: string
  location: string
  locality: string
  tagline: string
  statusLabel: string
  heroHeadlineLine1: string
  heroHeadlineLine2: string
  heroSummary: string
  introduction: string
  bio: string[]
  collaborationNote: string
  email: string | null
  avatar: PublicImageRef | null
  resumeUrl: string | null
}

export interface PublicSeoView {
  title: string
  description: string
  /** Valid `http(s)` base URL without trailing slash. */
  siteUrl: string
  ogImage: PublicImageRef | null
  analyticsId: string | null
}

export interface AcademicStat {
  value: string
  label: string
  detail: string
}

export interface PublicSocialState {
  scholarLink: SocialLink
  /** Null only when an admin-managed `socials` list intentionally omits LinkedIn. */
  linkedInLink: SocialLink | null
  socialLinks: SocialLink[]
}

export interface PublicProfileSlice extends PublicSocialState {
  profile: PublicProfileView
  almaMaters: AlmaMaterBadge[]
  affiliationStrip: AffiliationMark[]
  researchWorkflow: WorkflowStep[]
  processStandards: ProcessStandardBlock[]
  updatedAt: string | null
}

export interface PublicCollectionSlice<TItem> {
  items: TItem[]
  updatedAt: string | null
}

export interface PublicHomeView extends PublicProfileSlice {
  source: "baseline" | "database"
  seo: PublicSeoView
  navigation: readonly NavItem[]
  education: Education[]
  researchAreas: ResearchArea[]
  publications: Publication[]
  publicationFilters: PublicationFilter[]
  courses: Course[]
  faqs: FaqItem[]
  stats: AcademicStat[]
  updatedAt: string | null
}

export interface ManagedRows<TRow> {
  rows: TRow[]
  /** Total non-deleted + deleted rows in the table; > 0 means admin/seed owns it. */
  totalRows: number
}

export interface HomeSnapshotInput {
  profile: {
    record: IsoSerialized<ProfileRecord> | null
    avatar: PublicImageRef | null
  }
  settings: {
    record: IsoSerialized<SettingsRecord> | null
    ogImage: PublicImageRef | null
  }
  publications: ManagedRows<IsoSerialized<PublicationRecord>>
  specializations: ManagedRows<IsoSerialized<SpecializationRecord>>
  teaching: ManagedRows<IsoSerialized<TeachingRecord>>
  education: ManagedRows<IsoSerialized<EducationRecord>>
  faqs: ManagedRows<IsoSerialized<FaqRecord>>
}

export const DEFAULT_PUBLIC_SITE_URL = "http://localhost:3000"

export function normalizePublicSiteUrl(raw: string | null | undefined): string {
  const candidate = raw?.trim() || DEFAULT_PUBLIC_SITE_URL
  const parsed = siteUrlSchema.safeParse(candidate)
  if (!parsed.success) return DEFAULT_PUBLIC_SITE_URL
  const trimmed = parsed.data.replace(/\/+$/, "")
  return trimmed || DEFAULT_PUBLIC_SITE_URL
}

/** HTTPS anywhere; plain HTTP only on loopback (matches R2 / CSP policy). */
export function safeMediaUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol === "https:") return url.toString()
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    if (url.protocol === "http:" && loopback) return url.toString()
    return null
  } catch {
    return null
  }
}

function safeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    return url.protocol === "https:" ? url.toString() : null
  } catch {
    return null
  }
}

export function scholarTitleSearchUrl(title: string): string {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${title.trim()}"`)}`
}

export function deriveMonogram(name: string): string {
  const cleaned = name
    .trim()
    .replace(/^(?:dr|prof|professor|mr|mrs|ms)\.?\s+/i, "")
  const words = cleaned.split(/\s+/).filter(Boolean)
  if (words.length === 0) return staticProfile.monogram
  const first = words[0]!.charAt(0)
  const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : ""
  return `${first}${last}`.toUpperCase()
}

export function splitBioParagraphs(bio: string): string[] {
  const blocks = bio
    .split(/\r?\n[ \t]*\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (blocks.length > 1) return blocks
  const lines = bio
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
  return lines
}

function nonEmpty(value: string | null | undefined, fallback: string): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : fallback
}

export function deriveRoleShort(role: string): string {
  return /\bhead\b|\bhod\b/i.test(role) ? "HoD" : role.trim()
}

const VERIFIED_SHORT_INSTITUTIONS: Record<string, string> = {
  "amity university, jaipur": "Amity Jaipur",
  "savitribai phule pune university": "SPPU",
  "dr. b. a. marathwada university": "BAMU",
  "dr. babasaheb ambedkar marathwada university": "BAMU",
  "anjuman-i-islam's kalsekar technical campus (aiktc)": "AIKTC",
}

export function shortInstitutionLabel(institution: string): string {
  const known = VERIFIED_SHORT_INSTITUTIONS[institution.trim().toLowerCase()]
  if (known) return known
  const paren = /\(([A-Za-z0-9&.-]{2,12})\)/.exec(institution)
  if (paren?.[1]) return paren[1]
  return institution
    .replace(/\bUniversity\b/g, "Univ.")
    .replace(/\s+/g, " ")
    .trim()
}

const MONTH_INDEX: Record<string, string> = {
  jan: "Jan",
  january: "Jan",
  feb: "Feb",
  february: "Feb",
  mar: "Mar",
  march: "Mar",
  apr: "Apr",
  april: "Apr",
  may: "May",
  jun: "Jun",
  june: "Jun",
  jul: "Jul",
  july: "Jul",
  aug: "Aug",
  august: "Aug",
  sep: "Sep",
  sept: "Sep",
  september: "Sep",
  oct: "Oct",
  october: "Oct",
  nov: "Nov",
  november: "Nov",
  dec: "Dec",
  december: "Dec",
}

/** `"16th May 2024"` → `"May 2024"` (month + year only; never guesses a date). */
export function formatMonthYear(
  awardedOn: string | undefined,
  year: string
): string {
  const yearMatch = /(\d{4})/.exec(year)
  const resolvedYear = yearMatch?.[1] ?? year.trim()
  if (!awardedOn) return resolvedYear
  const match = /^(?:\d{1,2}(?:st|nd|rd|th)?\s+)?([A-Za-z]+)\s+(\d{4})$/.exec(
    awardedOn.trim()
  )
  const month = match?.[1] ? MONTH_INDEX[match[1].toLowerCase()] : undefined
  return month && match?.[2] ? `${month} ${match[2]}` : resolvedYear
}

/** `"Ph.D. Amity Jaipur (2024) · M.E. SPPU · B.E. BAMU"` from degree rows. */
export function formatDegreeTrail(education: readonly Education[]): string {
  return education
    .map((item) => {
      const yearMatch = /(\d{4})/.exec(item.year)
      const suffix = item.isDoctorate && yearMatch ? ` (${yearMatch[1]})` : ""
      return `${item.degree} ${shortInstitutionLabel(item.institution)}${suffix}`
    })
    .join(" · ")
}

/** `"2007 – 2024"` from the earliest and latest degree years. */
export function formatEducationYearRange(
  education: readonly Education[]
): string | null {
  const years = education
    .map((item) => /(\d{4})/.exec(item.year)?.[1])
    .filter((year): year is string => Boolean(year))
    .map(Number)
    .filter((year) => Number.isFinite(year))
  if (years.length === 0) return null
  const min = Math.min(...years)
  const max = Math.max(...years)
  return min === max ? String(max) : `${min} – ${max}`
}

export interface FloatingBadgeCopy {
  title: string
  subtitle: string
}

export function formatDoctorateBadge(
  education: readonly Education[]
): FloatingBadgeCopy | null {
  const phd =
    education.find((item) => item.isDoctorate) ??
    [...education].sort((a, b) => b.year.localeCompare(a.year))[0]
  if (!phd) return null
  return {
    title: [phd.degree, abbrevField(phd.field)]
      .filter(Boolean)
      .join(phd.field ? " in " : ""),
    subtitle: `${shortInstitutionLabel(phd.institution)} · ${formatMonthYear(phd.awardedOn, phd.year)}`,
  }
}

export function formatPublicationBadge(
  publications: readonly Publication[]
): FloatingBadgeCopy | null {
  const latest = publications[0]
  if (!latest) return null
  const stopwords = new Set(["and", "of", "the", "for", "in", "&"])
  const venueWords = latest.venue.trim().split(/\s+/).filter(Boolean)
  const initials = venueWords
    .filter((word) => !stopwords.has(word.toLowerCase()))
    .map((word) => word.charAt(0).toUpperCase())
    .join("")
  const venueLabel =
    latest.publisher && venueWords.length >= 4 && initials.length >= 2
      ? `${latest.publisher} ${initials}`
      : (latest.publisher ?? latest.venue)
  const topic = latest.topics[0]?.trim()
  return {
    title: topic && topic.length <= 26 ? topic : "Latest Publication",
    subtitle: `${venueLabel} · ${latest.year}`,
  }
}

function shortLocality(location: string): string {
  const parts = location
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]}, ${parts[parts.length - 1]}`
  }
  return location
}

function maxIso(values: readonly (string | null | undefined)[]): string | null {
  let max: string | null = null
  for (const value of values) {
    if (!value || Number.isNaN(Date.parse(value))) continue
    if (!max || Date.parse(value) > Date.parse(max)) max = value
  }
  return max
}

function resolveSocials(
  rawSocials: readonly unknown[] | null | undefined,
  managed: boolean
): PublicSocialState {
  if (!managed) {
    return {
      scholarLink: staticScholarLink,
      linkedInLink: staticLinkedInLink,
      socialLinks: [...staticSocialLinks],
    }
  }
  const valid: SocialLink[] = []
  const seen = new Set<string>()
  for (const raw of rawSocials ?? []) {
    const parsed = socialLinkSchema.safeParse(raw)
    if (!parsed.success) continue
    const item: SocialLink = {
      platform: parsed.data.platform,
      label: parsed.data.label,
      href: parsed.data.href,
      description: parsed.data.description,
    }
    const key = `${item.platform}:${item.href}`
    if (seen.has(key)) continue
    seen.add(key)
    valid.push(item)
  }
  const scholar = valid.find((link) => link.platform === "scholar") ?? null
  const linkedIn = valid.find((link) => link.platform === "linkedin") ?? null
  if (valid.length === 0) {
    return {
      scholarLink: staticScholarLink,
      linkedInLink: staticLinkedInLink,
      socialLinks: [...staticSocialLinks],
    }
  }
  return {
    // Publications / FAQ CTAs always have a safe full-record destination.
    scholarLink: scholar ?? staticScholarLink,
    // Explicitly managed socials may omit LinkedIn (no invented re-insertion).
    linkedInLink: linkedIn,
    socialLinks: valid,
  }
}

function baselineProfileView(fallbackSiteUrl?: string): PublicProfileView {
  void fallbackSiteUrl
  return {
    name: staticProfile.name,
    monogram: staticProfile.monogram,
    role: staticProfile.role,
    roleShort: deriveRoleShort(staticProfile.role),
    departmentShort: staticProfile.departmentShort,
    department: staticProfile.department,
    institution: staticProfile.institution,
    institutionShort: staticProfile.institutionShort,
    affiliation: `${staticProfile.institution} — ${staticProfile.department}`,
    location: staticProfile.location,
    locality: "New Panvel, India",
    tagline: staticProfile.tagline,
    statusLabel: staticProfile.statusLabel,
    heroHeadlineLine1: staticProfile.heroHeadlineLine1,
    heroHeadlineLine2: staticProfile.heroHeadlineLine2,
    heroSummary: staticProfile.heroSummary,
    introduction: staticProfile.introduction,
    bio: [...staticProfile.bio],
    collaborationNote: staticProfile.collaborationNote,
    email: null,
    avatar: null,
    resumeUrl: null,
  }
}

export const BASELINE_PROFILE_VIEW: PublicProfileView = baselineProfileView()

export function mapProfileSlice(
  input: HomeSnapshotInput["profile"]
): PublicProfileSlice {
  const row = input.record
  const base = baselineProfileView()
  if (!row) {
    return {
      ...resolveSocials(null, false),
      profile: base,
      almaMaters: staticAlmaMaters.map((item) => ({ ...item })),
      affiliationStrip: staticAffiliationStrip.map((item) => ({ ...item })),
      researchWorkflow: staticResearchWorkflow.map((item) => ({ ...item })),
      processStandards: staticProcessStandards.map((item) => ({ ...item })),
      updatedAt: null,
    }
  }

  const paragraphs = splitBioParagraphs(row.bio)
  const location = nonEmpty(row.location, base.location)
  const email =
    row.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email) ? row.email : null

  return {
    ...resolveSocials(row.socials, true),
    profile: {
      name: nonEmpty(row.name, base.name),
      monogram: deriveMonogram(nonEmpty(row.name, base.name)),
      role: nonEmpty(row.title, base.role),
      roleShort: deriveRoleShort(nonEmpty(row.title, base.role)),
      departmentShort: nonEmpty(row.departmentShort, base.departmentShort),
      department: nonEmpty(row.department, base.department),
      institution: nonEmpty(row.institution, base.institution),
      institutionShort: nonEmpty(row.institutionShort, base.institutionShort),
      affiliation: nonEmpty(row.affiliation, base.affiliation),
      location,
      locality: shortLocality(location),
      tagline: nonEmpty(row.tagline, base.tagline),
      statusLabel: nonEmpty(row.statusLabel, base.statusLabel),
      heroHeadlineLine1: nonEmpty(row.heroLine1, base.heroHeadlineLine1),
      heroHeadlineLine2: nonEmpty(row.heroLine2, base.heroHeadlineLine2),
      heroSummary: nonEmpty(row.heroSummary, base.heroSummary),
      introduction: nonEmpty(row.introduction, base.introduction),
      bio: paragraphs.length > 0 ? paragraphs : base.bio,
      collaborationNote: nonEmpty(
        row.collaborationNote,
        base.collaborationNote
      ),
      email,
      avatar: input.avatar,
      resumeUrl: safeMediaUrl(row.resumeUrl ?? null),
    },
    almaMaters:
      row.almaMaters.length > 0
        ? row.almaMaters.map((item) => ({ ...item }))
        : staticAlmaMaters.map((item) => ({ ...item })),
    affiliationStrip:
      row.affiliationStrip.length > 0
        ? row.affiliationStrip.map((item) => ({ ...item }))
        : staticAffiliationStrip.map((item) => ({ ...item })),
    researchWorkflow:
      row.researchWorkflow.length > 0
        ? row.researchWorkflow.map((item) => ({ ...item }))
        : staticResearchWorkflow.map((item) => ({ ...item })),
    processStandards:
      row.processStandards.length > 0
        ? row.processStandards.map((item) => ({ ...item }))
        : staticProcessStandards.map((item) => ({ ...item })),
    updatedAt: maxIso([row.updatedAt]),
  }
}

export function mapSeoView(
  input: HomeSnapshotInput["settings"],
  profile: PublicProfileView,
  fallbackSiteUrl?: string
): PublicSeoView {
  const defaults = createDefaultSettingsInput(
    normalizePublicSiteUrl(fallbackSiteUrl)
  )
  const row = input.record
  if (!row) {
    return {
      title: defaults.seoTitle,
      description: defaults.seoDescription,
      siteUrl: normalizePublicSiteUrl(defaults.siteUrl),
      ogImage: null,
      analyticsId: null,
    }
  }
  void profile
  return {
    title: nonEmpty(row.seoTitle, defaults.seoTitle),
    description: nonEmpty(row.seoDescription, defaults.seoDescription),
    siteUrl: normalizePublicSiteUrl(row.siteUrl || fallbackSiteUrl),
    ogImage: input.ogImage,
    analyticsId: row.analyticsId?.trim() || null,
  }
}

export function mapPublicationRecord(
  row: IsoSerialized<PublicationRecord>
): Publication {
  const title = row.title.trim()
  const bareDoi =
    row.doi && !/[\s<>"'`]/.test(row.doi.trim())
      ? row.doi.trim().replace(/^doi:\s*/i, "")
      : ""
  const doiUrl = bareDoi ? safeHttpsUrl(`https://doi.org/${bareDoi}`) : null
  const scholarUrl =
    safeHttpsUrl(row.scholarUrl) ??
    safeHttpsUrl(row.url) ??
    doiUrl ??
    scholarTitleSearchUrl(title)
  let recordLabel = "View on Google Scholar"
  try {
    const host = new URL(scholarUrl).hostname
    if (host === "doi.org") recordLabel = "Open DOI record"
    else if (!host.endsWith("scholar.google.com")) {
      recordLabel = "Open publication record"
    }
  } catch {
    // `scholarUrl` is always a validated https URL above.
  }
  const authors = row.authors.map((a) => a.trim()).filter(Boolean)
  return {
    id: row.id,
    title,
    venue: row.venue.trim(),
    publisher: row.publisher?.trim() || undefined,
    year: row.year,
    isReview: row.isReview,
    topics: row.topics.map((t) => t.trim()).filter(Boolean),
    authors: authors.length > 0 ? authors : undefined,
    scholarUrl,
    recordLabel,
    ...(doiUrl ? { doi: bareDoi } : {}),
  }
}

export function derivePublicationFilters(
  publications: readonly Publication[]
): PublicationFilter[] {
  const present = new Set<string>()
  for (const pub of publications) {
    for (const topic of pub.topics) present.add(topic)
  }
  const filters: PublicationFilter[] = [
    { value: "all", label: "All Publications" },
  ]
  const used = new Set<string>()
  for (const filter of staticPublicationFilters) {
    if (filter.value === "all") continue
    if (present.has(filter.value)) {
      filters.push({ value: filter.value, label: filter.label })
      used.add(filter.value)
    }
  }
  const extras = [...present]
    .filter((topic) => !used.has(topic))
    .sort((a, b) => a.localeCompare(b))
  for (const topic of extras) {
    filters.push({ value: topic, label: topic })
  }
  return filters
}

export function mapSpecializationRecord(
  row: IsoSerialized<SpecializationRecord>
): ResearchArea {
  return {
    id: row.slug,
    eyebrow: row.eyebrow.trim() || "Research Area",
    title: row.title.trim(),
    description: row.description.trim(),
    icon: row.icon,
    tags: row.tags.map((tag) => tag.trim()).filter(Boolean),
    visual: row.visual,
    wide: row.wide || undefined,
    flagship: row.flagship || undefined,
  }
}

export function mapTeachingRecord(row: IsoSerialized<TeachingRecord>): Course {
  return {
    id: row.id,
    title: row.title.trim(),
    category: row.category.trim() || "General",
  }
}

export function mapEducationRecord(
  row: IsoSerialized<EducationRecord>
): Education {
  return {
    id: row.id,
    degree: row.degree.trim(),
    field: row.field.trim(),
    institution: row.institution.trim(),
    year: row.year.trim(),
    awardedOn: row.awardedOn?.trim() || undefined,
    thesis: row.thesis?.trim() || undefined,
    isDoctorate: row.isDoctorate || undefined,
  }
}

export function mapFaqRecord(row: IsoSerialized<FaqRecord>): FaqItem {
  return {
    id: row.id,
    question: row.question.trim(),
    answer: row.answer.trim(),
  }
}

function pad2(count: number): string {
  return String(count).padStart(2, "0")
}

function shortInstitution(institution: string): string {
  return institution
    .replace(/\bUniversity\b/g, "Univ.")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function shortAwardedOn(awardedOn: string | undefined): string | null {
  if (!awardedOn) return null
  const match = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)(?:\s+\d{4})?$/i.exec(
    awardedOn.trim()
  )
  return match ? `${match[1]} ${match[2]}` : awardedOn.trim()
}

function abbrevField(field: string): string {
  const trimmed = field.trim()
  if (/computer science & engineering/i.test(trimmed)) return "CSE"
  if (/computer engineering/i.test(trimmed)) return "CE"
  if (/information technology/i.test(trimmed)) return "IT"
  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length >= 2 && trimmed.length > 18) {
    return words.map((w) => w.charAt(0).toUpperCase()).join("")
  }
  return trimmed
}

/** Live, vanity-free stats derived from whichever collections are displayed. */
export function deriveAcademicStats(
  education: readonly Education[],
  publications: readonly Publication[],
  courses: readonly Course[]
): AcademicStat[] {
  const stats: AcademicStat[] = []
  const doctorate =
    education.find((item) => item.isDoctorate) ??
    [...education].sort((a, b) => b.year.localeCompare(a.year))[0]
  if (doctorate) {
    const yearMatch = /(\d{4})/.exec(doctorate.year)
    const dateDetail = shortAwardedOn(doctorate.awardedOn)
    stats.push({
      value: yearMatch?.[1] ?? doctorate.year,
      label: `${doctorate.degree} ${doctorate.isDoctorate ? "Conferred" : "Awarded"}`,
      detail: `${shortInstitution(doctorate.institution)}${dateDetail ? ` · ${dateDetail}` : ""}`,
    })
  }
  if (education.length > 0) {
    const allComputing = education.every((item) =>
      /computer|computing|information|software|engineering/i.test(item.field)
    )
    const ascending = [...education].reverse()
    stats.push({
      value: pad2(education.length),
      label: allComputing ? "Computing Degrees" : "Academic Degrees",
      detail: ascending
        .map((item) =>
          [item.degree, abbrevField(item.field)].filter(Boolean).join(" ")
        )
        .join(" · "),
    })
  }
  if (publications.length > 0) {
    const years = publications.map((pub) => pub.year)
    const min = Math.min(...years)
    const max = Math.max(...years)
    stats.push({
      value: pad2(publications.length),
      label: "Selected Publications",
      detail: `Peer-reviewed venues · ${min === max ? String(max) : `${min}–${max}`}`,
    })
  }
  const categories = [
    ...new Set(courses.map((course) => course.category).filter(Boolean)),
  ]
  if (courses.length > 0) {
    stats.push({
      value: pad2(courses.length),
      label: "Courses Taught",
      detail:
        categories.length > 0
          ? `${categories.slice(0, 3).join(" · ")}${categories.length > 3 ? ` +${categories.length - 3}` : ""}`
          : "Departmental instruction",
    })
  }
  return stats
}

export function createBaselineHome(fallbackSiteUrl?: string): PublicHomeView {
  const profileSlice = mapProfileSlice({ record: null, avatar: null })
  const seo = mapSeoView(
    { record: null, ogImage: null },
    profileSlice.profile,
    fallbackSiteUrl
  )
  return {
    ...profileSlice,
    source: "baseline",
    seo,
    navigation,
    education: staticEducation.map((item) => ({ ...item })),
    researchAreas: staticResearchAreas.map((item) => ({
      ...item,
      tags: [...item.tags],
    })),
    publications: staticPublications.map((item) => ({
      ...item,
      topics: [...item.topics],
    })),
    publicationFilters: derivePublicationFilters(staticPublications),
    courses: staticCourses.map((item) => ({ ...item })),
    faqs: staticFaqs.map((item) => ({ ...item })),
    stats: academicStats.map((item) => ({ ...item })),
    updatedAt: null,
  }
}

function sliceMeta<TRow extends { updatedAt: string }, TItem>(
  managed: ManagedRows<TRow>,
  fallback: readonly TItem[],
  mapRow: (row: TRow) => TItem,
  cloneFallback: (item: TItem) => TItem
): PublicCollectionSlice<TItem> & { managed: boolean } {
  if (managed.totalRows === 0) {
    return {
      items: fallback.map(cloneFallback),
      updatedAt: null,
      managed: false,
    }
  }
  const items = managed.rows.map(mapRow)
  return {
    items,
    updatedAt: maxIso(managed.rows.map((row) => row.updatedAt)),
    managed: true,
  }
}

export function mergePublicHome(
  snapshot: HomeSnapshotInput,
  options: { fallbackSiteUrl?: string } = {}
): PublicHomeView {
  const profileSlice = mapProfileSlice(snapshot.profile)
  const seo = mapSeoView(
    snapshot.settings,
    profileSlice.profile,
    options.fallbackSiteUrl
  )

  const publications = sliceMeta(
    snapshot.publications,
    staticPublications,
    mapPublicationRecord,
    (item) => ({ ...item, topics: [...item.topics] })
  )
  const specializations = sliceMeta(
    snapshot.specializations,
    staticResearchAreas,
    mapSpecializationRecord,
    (item) => ({ ...item, tags: [...item.tags] })
  )
  const teaching = sliceMeta(
    snapshot.teaching,
    staticCourses,
    mapTeachingRecord,
    (item) => ({ ...item })
  )
  const education = sliceMeta(
    snapshot.education,
    staticEducation,
    mapEducationRecord,
    (item) => ({ ...item })
  )
  const faqs = sliceMeta(snapshot.faqs, staticFaqs, mapFaqRecord, (item) => ({
    ...item,
  }))

  const anyCollectionManaged =
    publications.managed ||
    specializations.managed ||
    teaching.managed ||
    education.managed ||
    faqs.managed
  const anyDerivedStatsManaged =
    publications.managed || teaching.managed || education.managed

  return {
    ...profileSlice,
    source:
      snapshot.profile.record ||
      snapshot.settings.record ||
      anyCollectionManaged
        ? "database"
        : "baseline",
    seo,
    navigation,
    education: education.items,
    researchAreas: specializations.items,
    publications: publications.items,
    publicationFilters: derivePublicationFilters(publications.items),
    courses: teaching.items,
    faqs: faqs.items,
    stats: anyDerivedStatsManaged
      ? deriveAcademicStats(education.items, publications.items, teaching.items)
      : academicStats.map((item) => ({ ...item })),
    updatedAt: maxIso([
      profileSlice.updatedAt,
      snapshot.settings.record?.updatedAt,
      publications.updatedAt,
      specializations.updatedAt,
      teaching.updatedAt,
      education.updatedAt,
      faqs.updatedAt,
    ]),
  }
}

// ── Non-home module summary DTOs (ISO dates only; ready for future routes) ──

export interface PublicMediaRef extends PublicImageRef {
  id: string
  mime: string
}

export type PublicArticleSummary = Omit<
  IsoSerialized<Article>,
  "content" | "coverMediaId"
> & {
  cover: PublicMediaRef | null
}

export type PublicBlogSummary = Omit<
  IsoSerialized<Blog>,
  "content" | "coverMediaId"
> & {
  cover: PublicMediaRef | null
}

export type PublicCertificationView = Omit<
  IsoSerialized<Certification>,
  "mediaId"
> & {
  media: PublicMediaRef | null
}

export type PublicAchievementView = IsoSerialized<Achievement>
export type PublicExperienceView = IsoSerialized<Experience>

// ── Step 12 — public route DTOs & pure helpers ──────────────────────────────

export type PublicArticleDetail = Omit<
  IsoSerialized<Article>,
  "coverMediaId"
> & {
  cover: PublicImageRef | null
}

export type PublicBlogDetail = Omit<IsoSerialized<Blog>, "coverMediaId"> & {
  cover: PublicImageRef | null
}

/** Collapses whitespace and trims to `maxLength` at a word boundary (… appended). */
export function plainTextExcerpt(text: string, maxLength = 200): string {
  const collapsed = text.replace(/\s+/gu, " ").trim()
  if (collapsed.length <= maxLength) return collapsed
  const boundary = collapsed.lastIndexOf(" ", maxLength)
  const stop = boundary >= Math.floor(maxLength * 0.6) ? boundary : maxLength
  return `${collapsed.slice(0, stop).trimEnd()}…`
}

const DATE_MONTH_YEAR = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const DATE_DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** ISO timestamp → "May 2024" (UTC) or null when missing/unparseable. */
export function formatIsoMonthYear(
  value: string | null | undefined
): string | null {
  const date = parseIsoDate(value)
  return date ? DATE_MONTH_YEAR.format(date) : null
}

/** ISO timestamp → "15 May 2024" (UTC) or null when missing/unparseable. */
export function formatIsoDayMonthYear(
  value: string | null | undefined
): string | null {
  const date = parseIsoDate(value)
  return date ? DATE_DAY_MONTH_YEAR.format(date) : null
}

/** `"March 2019 — Present"` style ranges; current roles ignore `end`. */
export function formatExperienceRange(
  start: string,
  end: string | null,
  isCurrent: boolean
): string {
  const startLabel = formatIsoMonthYear(start)
  const endLabel = formatIsoMonthYear(end)
  if (!startLabel) return endLabel ?? ""
  if (isCurrent || !endLabel) return `${startLabel} — Present`
  return `${startLabel} — ${endLabel}`
}
