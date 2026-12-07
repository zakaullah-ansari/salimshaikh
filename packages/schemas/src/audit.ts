import { z } from "zod"
import { auditFilterSchema, type AuditDiff, type AuditFilter } from "./auth"
import {
  AUDIT_ACTIONS,
  auditActionSchema,
  uuidSchema,
  type AuditAction,
} from "./common"
import type { SearchParamValue, SearchParamsInput } from "./crud"

export const AUDIT_PAGE_SIZES = [10, 20, 50, 100] as const
export const DEFAULT_AUDIT_PAGE_SIZE = 50
export const AUDIT_MAX_SEARCH_LENGTH = 160

/**
 * Admin timestamps across the workspace are rendered in `Asia/Kolkata`
 * (fixed UTC+05:30, no DST). Custom audit date filters use the exact same
 * calendar days so a row labelled "07 Dec 2026" is always inside `2026-12-07`.
 */
export const AUDIT_FILTER_TIME_ZONE = "Asia/Kolkata"
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1_000
const DAY_MS = 24 * 60 * 60 * 1_000

export const AUDIT_RANGE_FILTERS = [
  "all",
  "24h",
  "7d",
  "30d",
  "custom",
] as const
export const auditRangeFilterSchema = z.enum(AUDIT_RANGE_FILTERS)
export type AuditRangeFilter = z.infer<typeof auditRangeFilterSchema>

/** Past-tense event labels read naturally in both badges and filter options. */
export const AUDIT_ACTION_LABELS: Readonly<Record<AuditAction, string>> = {
  CREATE: "Created",
  UPDATE: "Updated",
  DELETE: "Permanently deleted",
  PUBLISH: "Published",
  ARCHIVE: "Archived",
  RESTORE: "Restored",
  REORDER: "Reordered",
  UPLOAD: "Uploaded",
  LOGIN: "Signed in",
  LOGIN_FAILED: "Sign-in failed",
  LOGOUT: "Signed out",
}

export const AUDIT_RANGE_LABELS: Readonly<Record<AuditRangeFilter, string>> = {
  all: "All time",
  "24h": "Last 24 hours",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  custom: "Custom dates",
}

export const auditListQuerySchema = z.strictObject({
  page: z.number().int().min(1).max(10_000),
  pageSize: z.number().int().min(10).max(100),
  action: z.union([z.literal("ALL"), auditActionSchema]),
  /** `"ALL"` or a canonical known entity name (never arbitrary URL text). */
  entity: z.string().min(1).max(80),
  actorId: z.union([z.literal("ALL"), uuidSchema]),
  range: auditRangeFilterSchema,
  /** Inclusive IST calendar day (`YYYY-MM-DD`), or `""` when unset. */
  from: z.string(),
  /** Inclusive IST calendar day (`YYYY-MM-DD`), or `""` when unset. */
  to: z.string(),
  q: z.string().max(AUDIT_MAX_SEARCH_LENGTH),
})
export type AuditListQuery = z.infer<typeof auditListQuerySchema>

export interface AuditParseOptions {
  /** Canonical entity names (registry ∪ DB distinct) matched case-insensitively. */
  knownEntities?: readonly string[]
  /** Valid admin IDs; unknown UUIDs fall back to `"ALL"` instead of empty pages. */
  knownActorIds?: readonly string[]
}

function firstParam(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function positiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || !/^\d+$/.test(raw.trim())) return fallback
  const parsed = Number.parseInt(raw.trim(), 10)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback
}

export interface IstDayBounds {
  /** Inclusive UTC instant at `00:00:00.000 +05:30`. */
  fromIso: string
  /** Inclusive UTC instant at `23:59:59.999 +05:30`. */
  toIso: string
}

/**
 * Strict real-calendar `YYYY-MM-DD` parser (rejects `2026-02-30`, non-leap
 * `2025-02-29`, signed years, and ISO datetime noise) mapped to exact IST
 * start/end instants. Years are bounded to 1970–2100 where IST is fixed +05:30.
 */
export function istDayBounds(raw: string | undefined): IstDayBounds | null {
  const value = raw?.trim() ?? ""
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1) {
    return null
  }
  const utcMidnight = Date.UTC(year, month - 1, day)
  const check = new Date(utcMidnight)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  const startMs = utcMidnight - IST_OFFSET_MS
  return {
    fromIso: new Date(startMs).toISOString(),
    toIso: new Date(startMs + DAY_MS - 1).toISOString(),
  }
}

function canonicalEntity(
  raw: string | undefined,
  knownEntities: readonly string[] | undefined
): string {
  const value = raw?.trim() ?? ""
  if (!value || value.toUpperCase() === "ALL") return "ALL"
  if (knownEntities) {
    const lower = value.toLowerCase()
    return knownEntities.find((entry) => entry.toLowerCase() === lower) ?? "ALL"
  }
  return /^[A-Za-z][A-Za-z0-9 _-]{0,79}$/.test(value) ? value : "ALL"
}

/**
 * Fail-soft `/admin/audit` URL parser: shared or hand-edited links with bad
 * enums, impossible dates, non-numeric pages, or unknown actors/entities fall
 * back to safe defaults instead of throwing 500s.
 */
export function parseAuditListSearchParams(
  params: SearchParamsInput = {},
  options: AuditParseOptions = {}
): AuditListQuery {
  const page = Math.min(10_000, positiveInt(firstParam(params.page), 1))
  const requestedSize = positiveInt(
    firstParam(params.pageSize),
    DEFAULT_AUDIT_PAGE_SIZE
  )
  const pageSize = Math.min(100, Math.max(10, requestedSize))

  const rawAction = (firstParam(params.action) ?? "").trim().toUpperCase()
  const action =
    rawAction && rawAction !== "ALL"
      ? (auditActionSchema.safeParse(rawAction).data ?? "ALL")
      : "ALL"

  const entity = canonicalEntity(
    firstParam(params.entity),
    options.knownEntities
  )

  const rawActor = (
    firstParam(params.actor) ??
    firstParam(params.actorId) ??
    ""
  ).trim()
  const parsedActor = uuidSchema.safeParse(rawActor)
  const actorId =
    parsedActor.success &&
    (!options.knownActorIds || options.knownActorIds.includes(parsedActor.data))
      ? parsedActor.data
      : "ALL"

  const rawRange = (firstParam(params.range) ?? "").trim().toLowerCase()
  let range = auditRangeFilterSchema.safeParse(rawRange).data ?? "all"
  let from = ""
  let to = ""
  const rawFrom = (firstParam(params.from) ?? "").trim()
  const rawTo = (firstParam(params.to) ?? "").trim()
  const validFrom = istDayBounds(rawFrom) ? rawFrom : ""
  const validTo = istDayBounds(rawTo) ? rawTo : ""
  // Explicit valid calendar dates always select `custom` so a no-JS GET form
  // can keep date inputs beside the selects without client range switching.
  if (range === "custom" || validFrom || validTo) {
    from = validFrom
    to = validTo
    if (from && to && from > to) {
      ;[from, to] = [to, from]
    }
    range = from || to ? "custom" : "all"
  }

  const q = (firstParam(params.q) ?? "")
    .trim()
    .slice(0, AUDIT_MAX_SEARCH_LENGTH)

  return { page, pageSize, action, entity, actorId, range, from, to, q }
}

const RANGE_LOOKBACK_MS: Partial<Record<AuditRangeFilter, number>> = {
  "24h": DAY_MS,
  "7d": 7 * DAY_MS,
  "30d": 30 * DAY_MS,
}

/**
 * Bridges UI `AuditListQuery` to the strict `auditFilterSchema` contract using
 * an injected clock (rolling windows) or exact IST calendar bounds (`custom`).
 */
export function toAuditFilter(
  query: AuditListQuery,
  now: Date = new Date()
): AuditFilter {
  let from: string | undefined
  let to: string | undefined
  const lookback = RANGE_LOOKBACK_MS[query.range]
  if (lookback) {
    from = new Date(now.getTime() - lookback).toISOString()
  } else if (query.range === "custom") {
    const fromBounds = query.from ? istDayBounds(query.from) : null
    const toBounds = query.to ? istDayBounds(query.to) : null
    from = fromBounds?.fromIso
    to = toBounds?.toIso
  }

  return auditFilterSchema.parse({
    page: query.page,
    pageSize: query.pageSize,
    ...(query.actorId !== "ALL" ? { actorId: query.actorId } : {}),
    ...(query.entity !== "ALL" ? { entity: query.entity } : {}),
    ...(query.action !== "ALL" ? { action: query.action } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  })
}

export function isPlainRecord(
  value: unknown
): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Tolerant reader for the `Json?` column: Prisma `JsonNull` / `DbNull` sentinels
 * are class instances (not plain records), and historical rows must never 500
 * the viewer if their JSON shape predates `auditDiffSchema`.
 */
export function normalizeAuditDiff(value: unknown): AuditDiff | null {
  if (!isPlainRecord(value)) return null
  const before = isPlainRecord(value.before) ? value.before : null
  const after = isPlainRecord(value.after) ? value.after : null
  if (!before && !after) return null
  return { before, after }
}

function canonicalJson(value: unknown): string {
  if (value === undefined) return '"__undefined__"'
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "null"
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
  return `{${entries.join(",")}}`
}

export type AuditDiffMode = "create" | "delete" | "update" | "snapshot" | "none"

export interface AuditFieldChanges {
  mode: AuditDiffMode
  /** Top-level fields added, removed, or modified (volatile `updatedAt` excluded on updates). */
  changed: string[]
  /** Top-level fields identical on both sides (including `updatedAt`). */
  unchanged: string[]
}

/** Order-insensitive object comparison; array order stays significant (reorder diffs). */
export function computeAuditFieldChanges(
  diff: AuditDiff | null
): AuditFieldChanges {
  if (!diff || (!diff.before && !diff.after)) {
    return { mode: "none", changed: [], unchanged: [] }
  }
  const { before, after } = diff
  if (!before && after) {
    return {
      mode: "create",
      changed: Object.keys(after).filter((key) => after[key] !== undefined),
      unchanged: [],
    }
  }
  if (before && !after) {
    return {
      mode: "delete",
      changed: Object.keys(before).filter((key) => before[key] !== undefined),
      unchanged: [],
    }
  }
  if (!before || !after) {
    return { mode: "snapshot", changed: [], unchanged: [] }
  }
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  const changed: string[] = []
  const unchanged: string[] = []
  for (const key of keys) {
    if (canonicalJson(before[key]) === canonicalJson(after[key])) {
      unchanged.push(key)
    } else if (key !== "updatedAt") {
      changed.push(key)
    } else {
      unchanged.push(key)
    }
  }
  return { mode: "update", changed, unchanged }
}

export interface SnapshotTitle {
  title: string | null
  subtitle: string | null
}

function cleanText(value: unknown, max = 160): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed
}

/** Human title/subtitle from a redacted `before` / `after` snapshot, per entity. */
export function extractSnapshotTitle(
  entity: string,
  snapshot: Record<string, unknown> | null
): SnapshotTitle {
  if (!snapshot) return { title: null, subtitle: null }
  const primary = (keys: readonly string[]): string | null => {
    for (const key of keys) {
      const text = cleanText(snapshot[key])
      if (text) return text
    }
    return null
  }
  const subtitle = primary(["slug"])

  switch (entity) {
    case "Media":
      return {
        title: primary(["filename"]),
        subtitle: primary(["alt", "mime"]),
      }
    case "Profile":
      return {
        title: primary(["name"]) ?? "Profile",
        subtitle: primary(["title"]),
      }
    case "Settings":
      return {
        title: primary(["seoTitle"]) ?? "SEO & settings",
        subtitle: primary(["siteUrl"]),
      }
    case "Education":
      return {
        title: primary(["degree"]),
        subtitle: primary(["institution"]),
      }
    case "Experience":
      return {
        title: primary(["role"]),
        subtitle: primary(["organization"]),
      }
    case "Faq":
      return { title: primary(["question"]), subtitle: null }
    case "Achievement":
    case "Certification":
      return {
        title: primary(["title"]),
        subtitle: primary(["issuer"]) ?? subtitle,
      }
    case "Teaching":
      return {
        title: primary(["title"]),
        subtitle: primary(["institution"]) ?? subtitle,
      }
    default:
      return {
        title: primary([
          "title",
          "filename",
          "name",
          "question",
          "degree",
          "role",
        ]),
        subtitle,
      }
  }
}

export const AUDIT_ACTION_SET: ReadonlySet<string> = new Set(AUDIT_ACTIONS)
