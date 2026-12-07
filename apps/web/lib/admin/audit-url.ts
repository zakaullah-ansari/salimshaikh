import {
  DEFAULT_AUDIT_PAGE_SIZE,
  type AuditListQuery,
} from "@workspace/schemas"

export interface AuditUrlOverrides {
  page?: number
  pageSize?: number
  action?: AuditListQuery["action"]
  entity?: string
  actorId?: AuditListQuery["actorId"]
  range?: AuditListQuery["range"]
  from?: string
  to?: string
  q?: string
  resetPage?: boolean
  /** Deep-linked entry ID; omitted entirely unless explicitly provided. */
  entry?: string | null
}

/** Serializes `/admin/audit` state, omitting defaults for clean shareable URLs. */
export function buildAuditHref(
  current: AuditListQuery,
  overrides: AuditUrlOverrides = {},
  basePath = "/admin/audit"
): string {
  const action = overrides.action ?? current.action
  const entity = (overrides.entity ?? current.entity).trim()
  const actorId = overrides.actorId ?? current.actorId
  const range = overrides.range ?? current.range
  const from = (overrides.from ?? current.from).trim()
  const to = (overrides.to ?? current.to).trim()
  const q = (overrides.q ?? current.q).trim()
  const pageSize = overrides.pageSize ?? current.pageSize
  const page = overrides.resetPage ? 1 : (overrides.page ?? current.page)

  const params = new URLSearchParams()
  if (action !== "ALL") params.set("action", action)
  if (entity && entity !== "ALL") params.set("entity", entity)
  if (actorId !== "ALL") params.set("actor", actorId)
  if (range !== "all") {
    params.set("range", range)
    if (range === "custom") {
      if (from) params.set("from", from)
      if (to) params.set("to", to)
    }
  }
  if (q) params.set("q", q)
  if (pageSize !== DEFAULT_AUDIT_PAGE_SIZE) {
    params.set("pageSize", String(pageSize))
  }
  if (page > 1) params.set("page", String(page))
  if (overrides.entry) params.set("entry", overrides.entry)

  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

export function hasActiveAuditFilters(query: AuditListQuery): boolean {
  return (
    query.action !== "ALL" ||
    query.entity !== "ALL" ||
    query.actorId !== "ALL" ||
    query.range !== "all" ||
    query.q.length > 0
  )
}

/**
 * Preserves non-default filters across GET sub-forms (search vs custom dates),
 * omitting whichever keys that sub-form edits itself.
 */
export function auditHiddenFilterInputs(
  query: AuditListQuery,
  omit: readonly string[] = []
): Record<string, string> {
  const omitted = new Set(omit)
  const hidden: Record<string, string> = {}
  if (query.action !== "ALL" && !omitted.has("action")) {
    hidden.action = query.action
  }
  if (query.entity !== "ALL" && !omitted.has("entity")) {
    hidden.entity = query.entity
  }
  if (query.actorId !== "ALL" && !omitted.has("actor")) {
    hidden.actor = query.actorId
  }
  if (query.range !== "all" && !omitted.has("range")) {
    hidden.range = query.range
    if (query.range === "custom") {
      if (query.from && !omitted.has("from")) hidden.from = query.from
      if (query.to && !omitted.has("to")) hidden.to = query.to
    }
  }
  if (query.q && !omitted.has("q")) hidden.q = query.q
  if (query.pageSize !== DEFAULT_AUDIT_PAGE_SIZE && !omitted.has("pageSize")) {
    hidden.pageSize = String(query.pageSize)
  }
  return hidden
}
