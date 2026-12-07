import type { MediaListQuery } from "@workspace/schemas"

export interface MediaUrlOverrides {
  kind?: MediaListQuery["kind"]
  view?: MediaListQuery["view"]
  q?: string
  page?: number
  pageSize?: number
  resetPage?: boolean
}

/** Serializes `/admin/media` filters, omitting defaults for clean URLs. */
export function buildMediaHref(
  current: MediaListQuery,
  overrides: MediaUrlOverrides = {},
  basePath = "/admin/media"
): string {
  const kind = overrides.kind ?? current.kind
  const view = overrides.view ?? current.view
  const q = (overrides.q ?? current.q).trim()
  const pageSize = overrides.pageSize ?? current.pageSize
  const page = overrides.resetPage ? 1 : (overrides.page ?? current.page)

  const params = new URLSearchParams()
  if (view !== "active") params.set("view", view)
  if (kind !== "all") params.set("kind", kind)
  if (q) params.set("q", q)
  if (pageSize !== 12) params.set("pageSize", String(pageSize))
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

export function mediaHiddenFilterInputs(
  query: MediaListQuery
): Record<string, string> {
  const hidden: Record<string, string> = {}
  if (query.view !== "active") hidden.view = query.view
  if (query.kind !== "all") hidden.kind = query.kind
  if (query.pageSize !== 12) hidden.pageSize = String(query.pageSize)
  return hidden
}
