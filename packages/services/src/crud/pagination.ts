import type { Paginated } from "@workspace/schemas"

export interface PaginationWindow {
  /** Requested page (>= 1). */
  requestedPage: number
  /** Last valid page (always >= 1, even when total === 0). */
  totalPages: number
  /** True when requestedPage > totalPages and total > 0 (caller should redirect/clamp). */
  outOfRange: boolean
  /** Effective page to display/query after clamping. */
  page: number
  pageSize: number
  skip: number
  take: number
}

export function paginateWindow(
  requestedPage: number,
  pageSize: number,
  total: number
): PaginationWindow {
  const safeSize = Math.max(1, Math.trunc(pageSize))
  const safeTotal = Math.max(0, Math.trunc(total))
  const safeRequested = Math.max(1, Math.trunc(requestedPage) || 1)
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize))
  const outOfRange = safeTotal > 0 && safeRequested > totalPages
  const page = Math.min(safeRequested, totalPages)

  return {
    requestedPage: safeRequested,
    totalPages,
    outOfRange,
    page,
    pageSize: safeSize,
    skip: (page - 1) * safeSize,
    take: safeSize,
  }
}

export function toPaginated<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number
): Paginated<T> {
  const window = paginateWindow(page, pageSize, total)
  return {
    items,
    total: Math.max(0, Math.trunc(total)),
    page: window.page,
    pageSize: window.pageSize,
    // Schema allows 0 totalPages when empty; UI uses Math.max(1, totalPages).
    totalPages: Math.ceil(Math.max(0, Math.trunc(total)) / window.pageSize),
  }
}

export type PaginationItem = number | "ellipsis-start" | "ellipsis-end"

/** Compact page links: first, last, current ± siblings, with ellipses for gaps. */
export function paginationItems(
  currentPage: number,
  totalPages: number,
  siblings = 1
): PaginationItem[] {
  const total = Math.max(1, Math.trunc(totalPages))
  const current = Math.min(total, Math.max(1, Math.trunc(currentPage) || 1))
  if (total <= 5 + siblings * 2) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }

  const start = Math.max(2, current - siblings)
  const end = Math.min(total - 1, current + siblings)
  const items: PaginationItem[] = [1]
  if (start > 2) items.push("ellipsis-start")
  for (let page = start; page <= end; page++) items.push(page)
  if (end < total - 1) items.push("ellipsis-end")
  items.push(total)
  return items
}

/** 1-based inclusive range shown in "Showing X–Y of Z"; [0, 0] when empty. */
export function paginationRange(
  page: number,
  pageSize: number,
  total: number
): { start: number; end: number } {
  if (total <= 0) return { start: 0, end: 0 }
  const start = (page - 1) * pageSize + 1
  return { start, end: Math.min(total, page * pageSize) }
}
