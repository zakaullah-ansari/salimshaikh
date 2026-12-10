import { z } from "zod"
import {
  sortDirectionSchema,
  statusSchema,
  uuidSchema,
  type SortDirection,
  type Status,
} from "./common"

export const LIST_STATUS_FILTERS = [
  "ALL",
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
] as const
export const listStatusFilterSchema = z.enum(LIST_STATUS_FILTERS).default("ALL")
export type ListStatusFilter = z.infer<typeof listStatusFilterSchema>

export const entityIdInputSchema = z.strictObject({ id: uuidSchema })
export type EntityIdInput = z.infer<typeof entityIdInputSchema>

export const STATUS_TRANSITIONS = [
  "PUBLISH",
  "DRAFT",
  "ARCHIVE",
  "RESTORE",
] as const
export const statusTransitionSchema = z.enum(STATUS_TRANSITIONS)
export type StatusTransition = z.infer<typeof statusTransitionSchema>

export const statusTransitionInputSchema = z.strictObject({
  id: uuidSchema,
  transition: statusTransitionSchema,
})
export type StatusTransitionInput = z.infer<typeof statusTransitionInputSchema>

/** Pure, client-safe URL slugifier (also re-exported by `@workspace/services`). */
export function slugifyTitle(input: string, maxLength = 80): string {
  const normalized = input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

  const limit = Math.max(1, Math.min(160, maxLength))
  let truncated = normalized.slice(0, limit)
  if (
    truncated.length < normalized.length &&
    normalized[truncated.length] !== "-" &&
    truncated.includes("-")
  ) {
    truncated = truncated.replace(/-[^-]*$/, "")
  }
  truncated = truncated.replace(/^-+|-+$/g, "")
  return truncated || "item"
}

/** Permanent deletion is only allowed on archived rows with exact title match. */
export const hardDeleteInputSchema = z.strictObject({
  id: uuidSchema,
  confirmTitle: z.string().max(400),
})
export type HardDeleteInput = z.infer<typeof hardDeleteInputSchema>

export const BULK_TRANSITIONS = [
  "PUBLISH",
  "DRAFT",
  "ARCHIVE",
  "RESTORE",
] as const
export const bulkTransitionSchema = z.enum(BULK_TRANSITIONS)
export type BulkTransition = z.infer<typeof bulkTransitionSchema>

export const bulkTransitionInputSchema = z.strictObject({
  ids: z.array(uuidSchema).min(1, "Select at least one item").max(100),
  transition: bulkTransitionSchema,
})
export type BulkTransitionInput = z.infer<typeof bulkTransitionInputSchema>

export type SearchParamValue = string | string[] | undefined
export type SearchParamsInput = Record<string, SearchParamValue>

export interface ListQueryOptions {
  /** Exact Prisma orderBy keys permitted for this module (prevents injection). */
  readonly allowedSorts: readonly string[]
  readonly defaultSort: string
  readonly defaultDir?: SortDirection
  readonly defaultPageSize?: number
}

export interface ParsedListQuery {
  page: number
  pageSize: number
  search: string
  statusFilter: ListStatusFilter
  /** `undefined` when `statusFilter === "ALL"`. */
  status: Status | undefined
  sortBy: string
  sortDir: SortDirection
}

const MAX_PAGE = 10_000

function firstParam(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || !/^\d+$/.test(raw.trim())) return fallback
  const parsed = Number.parseInt(raw.trim(), 10)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback
}

/**
 * Fail-soft URL search-param parser for admin list pages: malformed query
 * values fall back to safe defaults instead of throwing 500s on shared links,
 * and sort keys are strictly whitelisted against the module's Prisma columns.
 */
export function parseListSearchParams(
  params: SearchParamsInput,
  options: ListQueryOptions
): ParsedListQuery {
  const defaultSort = options.allowedSorts.includes(options.defaultSort)
    ? options.defaultSort
    : options.allowedSorts[0]
  if (!defaultSort) {
    throw new Error("parseListSearchParams requires at least one allowed sort")
  }

  const rawSort = firstParam(params.sort)?.trim()
  const sortBy =
    rawSort && options.allowedSorts.includes(rawSort) ? rawSort : defaultSort

  // Validate the raw param without `sortDirectionSchema`'s `.default("desc")`,
  // which would otherwise turn an omitted `?dir=` into "desc" and silently
  // override `options.defaultDir` (e.g. "asc" for manual `order` lists).
  const dirParsed = z
    .enum(["asc", "desc"])
    .safeParse(firstParam(params.dir)?.trim())
  const sortDir = dirParsed.success
    ? dirParsed.data
    : (options.defaultDir ?? "desc")

  const filterParsed = listStatusFilterSchema.safeParse(
    firstParam(params.status)?.trim().toUpperCase() || "ALL"
  )
  const statusFilter = filterParsed.success ? filterParsed.data : "ALL"
  const statusParsed =
    statusFilter === "ALL"
      ? undefined
      : statusSchema.safeParse(statusFilter).data

  const page = Math.min(MAX_PAGE, parsePositiveInt(firstParam(params.page), 1))
  const requestedSize = parsePositiveInt(
    firstParam(params.pageSize),
    options.defaultPageSize ?? 20
  )
  const pageSize = Math.min(50, Math.max(10, requestedSize))
  const search = (firstParam(params.q) ?? "").trim().slice(0, 200)

  return {
    page,
    pageSize,
    search,
    statusFilter,
    status: statusParsed,
    sortBy,
    sortDir,
  }
}
