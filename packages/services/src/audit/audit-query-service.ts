import {
  getPrisma,
  toAuditLogEntry,
  type AuditLogRow,
  type PrismaClient,
} from "@workspace/db"
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  computeAuditFieldChanges,
  extractSnapshotTitle,
  normalizeAuditDiff,
  parseAuditListSearchParams,
  toAuditFilter,
  uuidSchema,
  type Actor,
  type AuditAction,
  type AuditDiff,
  type AuditListQuery,
  type AuditLogEntry,
  type SearchParamsInput,
  type Status,
} from "@workspace/schemas"
import { paginateWindow, toPaginated } from "../crud/pagination"
import { assertAdmin } from "../errors"
import { redactSensitive } from "./audit-service"

export type AuditEntityKind = "auth" | "singleton" | "content" | "media"

export interface AuditEntityMeta {
  entity: string
  kind: AuditEntityKind
  /** Singular UI label ("Publication"). */
  label: string
  /** Plural UI label ("Publications"). */
  pluralLabel: string
  basePath: string | null
  /** Prisma delegate name (null for `Admin`). */
  delegate: Exclude<keyof AuditDbClient, "auditLog" | "admin"> | null
  /** Snapshot/live fields used for human titles, in priority order. */
  titleKeys: readonly string[]
  subtitleKeys: readonly string[]
}

function contentMeta(
  entity: string,
  label: string,
  pluralLabel: string,
  basePath: string,
  delegate: NonNullable<AuditEntityMeta["delegate"]>,
  titleKeys: readonly string[],
  subtitleKeys: readonly string[] = []
): AuditEntityMeta {
  return {
    entity,
    kind: "content",
    label,
    pluralLabel,
    basePath,
    delegate,
    titleKeys,
    subtitleKeys,
  }
}

/**
 * Canonical audit entity catalog. Kept in lockstep with every `*_ENTITY`
 * constant via `audit-query-service.test.ts` so drift fails CI.
 */
export const AUDIT_ENTITY_CATALOG: readonly AuditEntityMeta[] = [
  {
    entity: "Admin",
    kind: "auth",
    label: "Admin account",
    pluralLabel: "Admin accounts",
    basePath: null,
    delegate: null,
    titleKeys: [],
    subtitleKeys: [],
  },
  {
    entity: "Profile",
    kind: "singleton",
    label: "Profile",
    pluralLabel: "Profile",
    basePath: "/admin/profile",
    delegate: "profile",
    titleKeys: ["name"],
    subtitleKeys: ["title"],
  },
  {
    entity: "Settings",
    kind: "singleton",
    label: "SEO & settings",
    pluralLabel: "SEO & settings",
    basePath: "/admin/settings",
    delegate: "settings",
    titleKeys: ["seoTitle"],
    subtitleKeys: ["siteUrl"],
  },
  contentMeta(
    "Publication",
    "Publication",
    "Publications",
    "/admin/publications",
    "publication",
    ["title"],
    ["slug"]
  ),
  contentMeta(
    "Specialization",
    "Specialization",
    "Specializations",
    "/admin/specializations",
    "specialization",
    ["title"],
    ["slug"]
  ),
  contentMeta(
    "Article",
    "Article",
    "Articles",
    "/admin/articles",
    "article",
    ["title"],
    ["slug"]
  ),
  contentMeta(
    "Achievement",
    "Achievement",
    "Achievements",
    "/admin/achievements",
    "achievement",
    ["title"],
    ["issuer"]
  ),
  contentMeta(
    "Blog",
    "Blog post",
    "Blog posts",
    "/admin/blogs",
    "blog",
    ["title"],
    ["slug"]
  ),
  contentMeta(
    "Certification",
    "Certification",
    "Certifications",
    "/admin/certifications",
    "certification",
    ["title"],
    ["issuer"]
  ),
  contentMeta(
    "Teaching",
    "Course",
    "Courses",
    "/admin/teaching",
    "teaching",
    ["title"],
    ["institution"]
  ),
  contentMeta(
    "Education",
    "Education entry",
    "Education entries",
    "/admin/education",
    "education",
    ["degree"],
    ["institution"]
  ),
  contentMeta(
    "Experience",
    "Experience entry",
    "Experience entries",
    "/admin/experience",
    "experience",
    ["role"],
    ["organization"]
  ),
  contentMeta("Faq", "FAQ", "FAQs", "/admin/faqs", "faq", ["question"]),
  {
    entity: "Media",
    kind: "media",
    label: "Media file",
    pluralLabel: "Media files",
    basePath: "/admin/media",
    delegate: "media",
    titleKeys: ["filename"],
    subtitleKeys: ["alt", "mime"],
  },
] as const

const CATALOG_BY_ENTITY = new Map(
  AUDIT_ENTITY_CATALOG.map((meta) => [meta.entity, meta])
)

export function getAuditEntityMeta(entity: string): AuditEntityMeta | null {
  return CATALOG_BY_ENTITY.get(entity) ?? null
}

export type AuditDbClient = Pick<
  PrismaClient,
  | "auditLog"
  | "admin"
  | "profile"
  | "settings"
  | "publication"
  | "specialization"
  | "article"
  | "achievement"
  | "blog"
  | "certification"
  | "teaching"
  | "education"
  | "experience"
  | "faq"
  | "media"
>

export type AuditTargetState =
  "exists" | "deleted" | "trashed" | "unsaved" | "module" | "none"

export interface AuditTarget {
  href: string | null
  state: AuditTargetState
  status: Status | null
}

/** Serializable list-row DTO: omits full before/after snapshots, IP, and UA. */
export interface AuditLogSummary {
  id: string
  action: AuditAction
  actionLabel: string
  entity: string
  entityLabel: string
  entityId: string | null
  actorId: string | null
  actorEmail: string | null
  createdAt: string
  correlationId: string
  title: string
  subtitle: string | null
  changedFields: string[]
  extraChangedCount: number
  hasDiff: boolean
  target: AuditTarget
}

export interface AuditAffectedItem {
  id: string
  title: string
  href: string | null
  exists: boolean
}

export interface AuditEntryDetail extends AuditLogSummary {
  actorName: string | null
  ip: string | null
  userAgent: string | null
  /** Re-redacted on read as defense-in-depth for any pre-redaction rows. */
  diff: AuditDiff | null
  unchangedFields: string[]
  affectedItems: AuditAffectedItem[]
  /** Other entries appended under the same request `correlationId` (up to 10). */
  related: AuditLogSummary[]
}

export interface AuditEntityOption {
  value: string
  label: string
  count: number
}

export interface AuditActorOption {
  id: string
  email: string
  name: string
}

export interface AdminAuditListResult {
  query: AuditListQuery
  result: ReturnType<typeof toPaginated<AuditLogSummary>>
  outOfRange: boolean
  counts: {
    total: number
    byAction: Record<AuditAction, number>
  }
  options: {
    entities: AuditEntityOption[]
    actors: AuditActorOption[]
  }
  /** Resolved UTC bounds shown in the active-window hint (ISO strings). */
  window: { from: string | null; to: string | null }
}

const MAX_CHANGED_BADGES = 4
const MAX_RELATED = 10
const MAX_AFFECTED = 20
const MAX_HISTORICAL_ROWS = 200

interface FindManyDelegate {
  findMany(args: {
    where: Record<string, unknown>
    select?: Record<string, true>
    orderBy?: Record<string, string> | Record<string, string>[]
    take?: number
  }): Promise<Record<string, unknown>[]>
}

interface SubjectResolution {
  title: string | null
  subtitle: string | null
  target: AuditTarget
}

function shortId(id: string): string {
  return uuidSchema.safeParse(id).success
    ? `${id.slice(0, 8)}…`
    : id.length > 28
      ? `${id.slice(0, 27)}…`
      : id
}

function asStatus(value: unknown): Status | null {
  return value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED"
    ? value
    : null
}

function asIsoOrNull(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString()
  return typeof value === "string" && value ? value : null
}

function mediaHref(filename: string, trashed: boolean): string {
  const params = new URLSearchParams()
  if (trashed) params.set("view", "trash")
  if (filename.trim()) params.set("q", filename.trim())
  const qs = params.toString()
  return qs ? `/admin/media?${qs}` : "/admin/media"
}

function buildAuditWhere(
  filter: ReturnType<typeof toAuditFilter>,
  q: string
): Record<string, unknown> {
  const where: Record<string, unknown> = {}
  if (filter.action) where.action = filter.action
  if (filter.entity) where.entity = filter.entity
  if (filter.actorId) where.actorId = filter.actorId
  if (filter.from || filter.to) {
    where.createdAt = {
      ...(filter.from ? { gte: new Date(filter.from) } : {}),
      ...(filter.to ? { lte: new Date(filter.to) } : {}),
    }
  }
  if (q) {
    const contains = { contains: q, mode: "insensitive" as const }
    where.OR = [
      { actorEmail: contains },
      { entity: contains },
      { entityId: contains },
      { correlationId: contains },
      { id: contains },
    ]
  }
  return where
}

function ownSnapshotTitle(entry: AuditLogEntry): {
  title: string | null
  subtitle: string | null
} {
  const fromAfter = extractSnapshotTitle(
    entry.entity,
    entry.diff?.after ?? null
  )
  if (fromAfter.title) return fromAfter
  const fromBefore = extractSnapshotTitle(
    entry.entity,
    entry.diff?.before ?? null
  )
  return {
    title: fromBefore.title ?? fromAfter.title,
    subtitle: fromBefore.subtitle ?? fromAfter.subtitle,
  }
}

function liveTitle(
  meta: AuditEntityMeta,
  row: Record<string, unknown>
): { title: string | null; subtitle: string | null } {
  const extracted = extractSnapshotTitle(meta.entity, row)
  return { title: extracted.title, subtitle: extracted.subtitle }
}

function uuidList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const ids: string[] = []
  for (const item of value) {
    const parsed = typeof item === "string" ? uuidSchema.safeParse(item) : null
    if (parsed?.success && !ids.includes(parsed.data)) ids.push(parsed.data)
    if (ids.length >= MAX_AFFECTED) break
  }
  return ids
}

function multiItemTitle(
  entry: AuditLogEntry,
  meta: AuditEntityMeta
): { title: string; subtitle: string | null } | null {
  if (entry.entityId !== null || meta.kind !== "content") return null
  if (entry.action === "REORDER") {
    const order = entry.diff?.after?.order
    const count = Array.isArray(order) ? order.length : null
    return {
      title: `${meta.pluralLabel} order`,
      subtitle:
        count !== null
          ? `${count} item${count === 1 ? "" : "s"} reordered`
          : "Manual order updated",
    }
  }
  const afterIds = uuidList(entry.diff?.after?.ids)
  const beforeIds = uuidList(entry.diff?.before?.ids)
  const rawCount = entry.diff?.after?.changedCount
  const count =
    typeof rawCount === "number" && Number.isFinite(rawCount)
      ? Math.max(0, Math.trunc(rawCount))
      : afterIds.length || beforeIds.length
  if (count === 0) return null
  return {
    title: `${count} ${count === 1 ? meta.label.toLowerCase() : meta.pluralLabel.toLowerCase()}`,
    subtitle: "Bulk status change",
  }
}

function redactEntryDiff(diff: AuditDiff | null): AuditDiff | null {
  if (!diff) return null
  return normalizeAuditDiff(redactSensitive(diff))
}

/**
 * Resolves live titles + safe admin links for a bounded batch of entries
 * (one page, or one entry + its correlated siblings). Never links to deleted
 * rows; soft-deleted content rows remain valid `/edit` destinations.
 */
interface ResolvedSubjects {
  byEntryId: Map<string, SubjectResolution>
  liveByKey: Map<string, Record<string, unknown>>
}

async function resolveSubjects(
  db: AuditDbClient,
  entries: readonly AuditLogEntry[]
): Promise<ResolvedSubjects> {
  const idsByDelegate = new Map<string, Set<string>>()
  const addId = (delegate: string | null, id: string | null) => {
    if (!delegate || !id || !uuidSchema.safeParse(id).success) return
    const set = idsByDelegate.get(delegate) ?? new Set<string>()
    set.add(id)
    idsByDelegate.set(delegate, set)
  }
  let needsProfile = false
  let needsSettings = false

  for (const entry of entries) {
    const meta = getAuditEntityMeta(entry.entity)
    if (!meta) continue
    if (meta.entity === "Profile") needsProfile = true
    else if (meta.entity === "Settings") needsSettings = true
    else if (meta.kind === "content" || meta.kind === "media") {
      addId(meta.delegate, entry.entityId)
      for (const id of uuidList(entry.diff?.after?.ids)) {
        addId(meta.delegate, id)
      }
      for (const id of uuidList(entry.diff?.before?.ids)) {
        addId(meta.delegate, id)
      }
    }
  }

  const liveByKey = new Map<string, Record<string, unknown>>()
  const tasks: Promise<void>[] = []
  for (const meta of AUDIT_ENTITY_CATALOG) {
    if (!meta.delegate) continue
    if (meta.entity === "Profile" && needsProfile) {
      tasks.push(
        (db.profile as unknown as FindManyDelegate)
          .findMany({
            where: { key: "default" },
            select: { key: true, name: true, title: true, status: true },
          })
          .then((rows) => {
            if (rows[0]) liveByKey.set("Profile:default", rows[0])
          })
      )
      continue
    }
    if (meta.entity === "Settings" && needsSettings) {
      tasks.push(
        (db.settings as unknown as FindManyDelegate)
          .findMany({
            where: { key: "default" },
            select: {
              key: true,
              seoTitle: true,
              siteUrl: true,
              status: true,
            },
          })
          .then((rows) => {
            if (rows[0]) liveByKey.set("Settings:default", rows[0])
          })
      )
      continue
    }
    const ids = [...(idsByDelegate.get(meta.delegate) ?? [])]
    if (ids.length === 0) continue
    const select: Record<string, true> = {
      id: true,
      // Media has no `status` column; trash state is `deletedAt !== null`.
      ...(meta.kind === "media" ? { deletedAt: true } : { status: true }),
    }
    for (const key of [...meta.titleKeys, ...meta.subtitleKeys]) {
      select[key] = true
    }
    const delegate = db[meta.delegate] as unknown as FindManyDelegate
    tasks.push(
      delegate.findMany({ where: { id: { in: ids } }, select }).then((rows) => {
        for (const row of rows) {
          if (typeof row.id === "string") {
            liveByKey.set(`${meta.entity}:${row.id}`, row)
          }
        }
      })
    )
  }
  await Promise.all(tasks)

  // Latest CREATE/UPDATE snapshot title for rows whose target no longer exists
  // (e.g. PUBLISH logged `{id, status}` before a later permanent delete).
  const historicalPairs = new Map<
    string,
    { entity: string; entityId: string }
  >()
  for (const entry of entries) {
    const meta = getAuditEntityMeta(entry.entity)
    if (
      !meta ||
      (meta.kind !== "content" && meta.kind !== "media") ||
      !entry.entityId
    ) {
      continue
    }
    const key = `${entry.entity}:${entry.entityId}`
    if (liveByKey.has(key)) continue
    const own = ownSnapshotTitle(entry)
    if (!own.title) {
      historicalPairs.set(key, {
        entity: entry.entity,
        entityId: entry.entityId,
      })
    }
  }
  const historicalTitles = new Map<
    string,
    { title: string; subtitle: string | null }
  >()
  if (historicalPairs.size > 0) {
    const historyRows = await (
      db.auditLog as unknown as FindManyDelegate
    ).findMany({
      where: {
        action: { in: ["CREATE", "UPDATE"] },
        OR: [...historicalPairs.values()],
      },
      select: { entity: true, entityId: true, diff: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MAX_HISTORICAL_ROWS,
    })
    for (const row of historyRows) {
      const entity = row.entity
      const entityId = row.entityId
      if (typeof entity !== "string" || typeof entityId !== "string") continue
      const key = `${entity}:${entityId}`
      if (historicalTitles.has(key) || !historicalPairs.has(key)) continue
      const diff = redactEntryDiff(normalizeAuditDiff(row.diff))
      if (!diff) continue
      const fromAfter = extractSnapshotTitle(entity, diff.after)
      const fromBefore = fromAfter.title
        ? { title: null, subtitle: null }
        : extractSnapshotTitle(entity, diff.before)
      const title = fromAfter.title ? fromAfter : fromBefore
      const subtitle = fromAfter.title
        ? fromAfter.subtitle
        : (fromBefore.subtitle ?? fromAfter.subtitle)
      if (title.title) {
        historicalTitles.set(key, {
          title: title.title,
          subtitle,
        })
      }
    }
  }

  const resolved = new Map<string, SubjectResolution>()
  for (const entry of entries) {
    const meta = getAuditEntityMeta(entry.entity)
    const own = ownSnapshotTitle(entry)
    const fallbackId = entry.entityId ? shortId(entry.entityId) : null

    if (!meta) {
      resolved.set(entry.id, {
        title: own.title ?? fallbackId ?? `${entry.entity} event`,
        subtitle: own.subtitle,
        target: { href: null, state: "none", status: null },
      })
      continue
    }

    if (meta.kind === "auth") {
      const failed = entry.action === "LOGIN_FAILED"
      resolved.set(entry.id, {
        title: failed
          ? "Failed sign-in attempt"
          : (entry.actorEmail ?? "Admin session"),
        subtitle: failed
          ? "Attempted email is stored only as a redacted hash"
          : null,
        target: { href: null, state: "none", status: null },
      })
      continue
    }

    if (meta.kind === "singleton") {
      const live = liveByKey.get(`${meta.entity}:default`)
      const liveNamed = live ? liveTitle(meta, live) : null
      resolved.set(entry.id, {
        title: liveNamed?.title ?? own.title ?? meta.label,
        subtitle: liveNamed?.subtitle ?? own.subtitle,
        target: live
          ? {
              href: meta.basePath,
              state: "exists",
              status: asStatus(live.status),
            }
          : { href: null, state: "unsaved", status: null },
      })
      continue
    }

    if (entry.entityId === null) {
      const multi = multiItemTitle(entry, meta)
      resolved.set(entry.id, {
        title: multi?.title ?? meta.pluralLabel,
        subtitle: multi?.subtitle ?? null,
        target:
          meta.kind === "content" && meta.basePath
            ? { href: meta.basePath, state: "module", status: null }
            : { href: null, state: "none", status: null },
      })
      continue
    }

    const key = `${meta.entity}:${entry.entityId}`
    const live = liveByKey.get(key)
    const liveNamed = live ? liveTitle(meta, live) : null
    const historical = historicalTitles.get(key) ?? null
    const title =
      liveNamed?.title ??
      own.title ??
      historical?.title ??
      fallbackId ??
      meta.label
    const subtitle =
      liveNamed?.subtitle ?? own.subtitle ?? historical?.subtitle ?? null

    if (meta.kind === "media") {
      const deletedAt = live ? asIsoOrNull(live.deletedAt) : null
      const filename = liveNamed?.title ?? own.title ?? historical?.title ?? ""
      resolved.set(entry.id, {
        title,
        subtitle,
        target:
          live && entry.action !== "DELETE"
            ? {
                href: mediaHref(filename, deletedAt !== null),
                state: deletedAt !== null ? "trashed" : "exists",
                status: null,
              }
            : { href: null, state: "deleted", status: null },
      })
      continue
    }

    resolved.set(entry.id, {
      title,
      subtitle,
      target:
        live && meta.basePath
          ? {
              href: `${meta.basePath}/${entry.entityId}/edit`,
              state: "exists",
              status: asStatus(live.status),
            }
          : { href: null, state: "deleted", status: null },
    })
  }

  return { byEntryId: resolved, liveByKey }
}

function toSummary(
  entry: AuditLogEntry,
  resolution: SubjectResolution | undefined
): AuditLogSummary {
  const meta = getAuditEntityMeta(entry.entity)
  const changes = computeAuditFieldChanges(entry.diff)
  const changedFields = changes.changed.slice(0, MAX_CHANGED_BADGES)
  return {
    id: entry.id,
    action: entry.action,
    actionLabel: AUDIT_ACTION_LABELS[entry.action],
    entity: entry.entity,
    entityLabel: meta?.label ?? entry.entity,
    entityId: entry.entityId,
    actorId: entry.actorId,
    actorEmail: entry.actorEmail ?? null,
    createdAt: entry.createdAt.toISOString(),
    correlationId: entry.correlationId,
    title:
      resolution?.title ??
      (entry.entityId ? shortId(entry.entityId) : `${entry.entity} event`),
    subtitle: resolution?.subtitle ?? null,
    changedFields,
    extraChangedCount: Math.max(
      0,
      changes.changed.length - changedFields.length
    ),
    hasDiff: entry.diff !== null,
    target: resolution?.target ?? {
      href: null,
      state: "none",
      status: null,
    },
  }
}

function emptyActionCounts(): Record<AuditAction, number> {
  return Object.fromEntries(
    AUDIT_ACTIONS.map((action) => [action, 0])
  ) as Record<AuditAction, number>
}

export async function listAuditLogs(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: AuditDbClient = getPrisma(),
  now: Date = new Date()
): Promise<AdminAuditListResult> {
  assertAdmin(actor)

  const [total, actionGroups, entityGroups, admins] = await Promise.all([
    db.auditLog.count(),
    db.auditLog.groupBy({
      by: ["action"],
      _count: { _all: true },
    }),
    db.auditLog.groupBy({
      by: ["entity"],
      _count: { _all: true },
    }),
    db.admin.findMany({
      select: { id: true, email: true, name: true },
      orderBy: { email: "asc" },
    }),
  ])

  const entityCounts = new Map<string, number>()
  for (const group of entityGroups) {
    entityCounts.set(group.entity, group._count._all)
  }
  const knownEntities = [
    ...new Set([
      ...AUDIT_ENTITY_CATALOG.map((meta) => meta.entity),
      ...[...entityCounts.keys()].filter(
        (entity) => typeof entity === "string" && entity.length <= 80
      ),
    ]),
  ]
  const actors: AuditActorOption[] = admins.map((admin) => ({
    id: admin.id,
    email: admin.email,
    name: admin.name,
  }))

  const query = parseAuditListSearchParams(rawParams, {
    knownEntities,
    knownActorIds: actors.map((entry) => entry.id),
  })
  const filter = toAuditFilter(query, now)
  const where = buildAuditWhere(filter, query.q)
  const filteredTotal = await db.auditLog.count({ where })
  const window = paginateWindow(query.page, query.pageSize, filteredTotal)
  const rows: AuditLogRow[] = window.outOfRange
    ? []
    : await db.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: window.skip,
        take: window.take,
      })

  const entries = rows.map((row) => toAuditLogEntry(row))
  const { byEntryId } = await resolveSubjects(db, entries)
  const items = entries.map((entry) =>
    toSummary(entry, byEntryId.get(entry.id))
  )

  const byAction = emptyActionCounts()
  for (const group of actionGroups) {
    if (group.action in byAction) {
      byAction[group.action] = group._count._all
    }
  }

  const options: AuditEntityOption[] = knownEntities
    .map((entity) => ({
      value: entity,
      label: getAuditEntityMeta(entity)?.label ?? entity,
      count: entityCounts.get(entity) ?? 0,
    }))
    .sort(
      (a, b) =>
        a.label.localeCompare(b.label, "en") || a.value.localeCompare(b.value)
    )

  return {
    query,
    result: toPaginated(items, filteredTotal, query.page, query.pageSize),
    outOfRange: window.outOfRange,
    counts: { total, byAction },
    options: { entities: options, actors },
    window: { from: filter.from ?? null, to: filter.to ?? null },
  }
}

export async function getAuditLogEntryForAdmin(
  actor: Actor | null | undefined,
  rawId: string,
  db: AuditDbClient = getPrisma()
): Promise<AuditEntryDetail | null> {
  assertAdmin(actor)
  const id = uuidSchema.parse(rawId)
  const row = await db.auditLog.findUnique({ where: { id } })
  if (!row) return null

  const base = toAuditLogEntry(row)
  const entry: AuditLogEntry = {
    ...base,
    diff: redactEntryDiff(base.diff),
  }
  const relatedRows = await db.auditLog.findMany({
    where: { correlationId: entry.correlationId, id: { not: entry.id } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: MAX_RELATED,
  })
  const relatedEntries = relatedRows.map((related) => {
    const parsed = toAuditLogEntry(related)
    return { ...parsed, diff: redactEntryDiff(parsed.diff) }
  })

  const all = [entry, ...relatedEntries]
  const { byEntryId, liveByKey } = await resolveSubjects(db, all)
  const summary = toSummary(entry, byEntryId.get(entry.id))
  const changes = computeAuditFieldChanges(entry.diff)
  const meta = getAuditEntityMeta(entry.entity)
  const admin = entry.actorId
    ? await db.admin.findUnique({
        where: { id: entry.actorId },
        select: { name: true },
      })
    : null

  const affectedIds =
    meta?.kind === "content"
      ? [
          ...new Set([
            ...uuidList(entry.diff?.after?.ids),
            ...uuidList(entry.diff?.before?.ids),
          ]),
        ].slice(0, MAX_AFFECTED)
      : []
  const affectedItems: AuditAffectedItem[] = affectedIds.map((affectedId) => {
    const live = liveByKey.get(`${entry.entity}:${affectedId}`)
    const named = live && meta ? liveTitle(meta, live) : null
    const basePath = live ? meta?.basePath : null
    return {
      id: affectedId,
      title: named?.title ?? shortId(affectedId),
      href: basePath ? `${basePath}/${affectedId}/edit` : null,
      exists: basePath !== null,
    }
  })

  return {
    ...summary,
    changedFields: changes.changed,
    extraChangedCount: 0,
    actorName: admin?.name ?? null,
    ip: entry.ip,
    userAgent: entry.userAgent,
    diff: entry.diff,
    unchangedFields: changes.unchanged,
    affectedItems,
    related: relatedEntries.map((related) =>
      toSummary(related, byEntryId.get(related.id))
    ),
  }
}
