import type { ParsedListQuery, SearchParamsInput } from "@workspace/schemas"

export interface ListUrlOverrides {
  q?: string
  status?: string
  sort?: string
  dir?: string
  page?: number
  pageSize?: number
  /** Reset to page 1 when filters/sort change. */
  resetPage?: boolean
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Builds admin list URLs preserving current filters/sort while omitting noisy
 * defaults (`page=1`, `status=ALL`, empty `q`).
 */
export function buildListHref(
  basePath: string,
  current: ParsedListQuery,
  overrides: ListUrlOverrides = {}
): string {
  const params = new URLSearchParams()
  const merged = {
    q: overrides.q ?? current.search,
    status: overrides.status ?? current.statusFilter,
    sort: overrides.sort ?? current.sortBy,
    dir: overrides.dir ?? current.sortDir,
    pageSize: overrides.pageSize ?? current.pageSize,
    page: overrides.resetPage ? 1 : (overrides.page ?? current.page),
  }

  if (merged.q.trim()) params.set("q", merged.q.trim())
  if (merged.status && merged.status !== "ALL") {
    params.set("status", merged.status)
  }
  params.set("sort", merged.sort)
  params.set("dir", merged.dir)
  if (merged.pageSize !== 20) params.set("pageSize", String(merged.pageSize))
  if (merged.page > 1) params.set("page", String(merged.page))

  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

/** Normalizes raw Next `searchParams` for hidden form inputs. */
export function hiddenFilterInputs(
  query: ParsedListQuery,
  raw?: SearchParamsInput
): Record<string, string> {
  const hidden: Record<string, string> = {}
  if (query.statusFilter !== "ALL") hidden.status = query.statusFilter
  const rawSort = firstValue(raw?.sort)
  const rawDir = firstValue(raw?.dir)
  if (rawSort) hidden.sort = query.sortBy
  if (rawDir) hidden.dir = query.sortDir
  if (query.pageSize !== 20) hidden.pageSize = String(query.pageSize)
  return hidden
}
