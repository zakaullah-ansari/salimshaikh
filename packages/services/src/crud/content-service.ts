import type { Prisma, PrismaClient } from "@workspace/db"
import {
  parseListSearchParams,
  type Actor,
  type ListQueryOptions,
  type Paginated,
  type ParsedListQuery,
  type SearchParamsInput,
  type Status,
} from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import type { BulkTransitionRepo } from "./bulk"
import type {
  HardDeleteRepo,
  LifecycleRow,
  StatusTransitionRepo,
} from "./lifecycle"
import { createMediaRefValidator, type MediaRefCheck } from "./media-refs"
import { paginateWindow, toPaginated } from "./pagination"
import { mapPrismaWriteError } from "./prisma-errors"
import type { ReorderEntry, ReorderRepo } from "./reorder"

export interface ContentRow extends LifecycleRow {
  order: number
}

export interface ContentStatusCounts {
  ALL: number
  DRAFT: number
  PUBLISHED: number
  ARCHIVED: number
}

export interface AdminContentListResult<TDomain> {
  query: ParsedListQuery
  result: Paginated<TDomain>
  counts: ContentStatusCounts
  outOfRange: boolean
}

export type SlugOwnerLookup = (
  slug: string,
  excludeId?: string
) => Promise<{ id: string } | null>

/**
 * Structural subset of a Prisma model delegate shared by all 10 content tables.
 * Declared with method syntax (bivariant params) so concrete Prisma delegates
 * assign cleanly without `any` or generated-client coupling.
 */
export interface PrismaContentDelegate<TRow extends ContentRow> {
  findFirst(args: { where: Record<string, unknown> }): Promise<TRow | null>
  findUnique(args: { where: { id: string } }): Promise<TRow | null>
  findMany(args?: {
    where?: Record<string, unknown>
    orderBy?: Record<string, unknown>[]
    skip?: number
    take?: number
  }): Promise<TRow[]>
  count(args: { where: Record<string, unknown> }): Promise<number>
  groupBy(args: {
    by: ["status"]
    where: Record<string, unknown>
    _count: { _all: true }
  }): Promise<{ status: Status; _count: { _all: number } }[]>
  aggregate(args: {
    where: Record<string, unknown>
    _max: { order: true }
  }): Promise<{ _max: { order: number | null } }>
  create(args: { data: Record<string, unknown> }): Promise<TRow>
  update(args: {
    where: { id: string }
    data: Record<string, unknown>
  }): Promise<TRow>
  updateMany(args: {
    where: Record<string, unknown>
    data: Record<string, unknown>
  }): Promise<{ count: number }>
  delete(args: { where: { id: string } }): Promise<TRow>
}

export type ContentLifecycleRepo<TRow extends ContentRow> =
  StatusTransitionRepo<TRow> &
    BulkTransitionRepo<TRow> &
    HardDeleteRepo<TRow> &
    ReorderRepo<TRow>

export interface ContentStore<
  TRow extends ContentRow,
> extends ContentLifecycleRepo<TRow> {
  readonly entityLabel: string
  readonly delegate: PrismaContentDelegate<TRow>
  readonly activeOrderBy: Record<string, unknown>[]
  readonly findSlugOwner?: SlugOwnerLookup
  readonly validateMediaRefs?: (
    checks: readonly MediaRefCheck[]
  ) => Promise<void>
  nextOrder(): Promise<number>
  createRow(data: Record<string, unknown>): Promise<TRow>
  /** Compare-and-swap update; throws CONFLICT if the row changed underneath. */
  updateRow(
    id: string,
    data: Record<string, unknown>,
    expectedStatus: Status
  ): Promise<TRow>
  countWhere(where: Record<string, unknown>): Promise<number>
  countByStatus(): Promise<ContentStatusCounts>
}

export type ContentClient = PrismaClient | Prisma.TransactionClient

export interface ContentStoreOptions<TRow extends ContentRow> {
  entityLabel: string
  getConfirmationText: (row: TRow) => string
  activeOrderBy?: Record<string, unknown>[]
  /** Provide only for models with a globally unique `slug` column. */
  findSlugOwner?: SlugOwnerLookup
}

const DEFAULT_ACTIVE_ORDER_BY: Record<string, unknown>[] = [
  { order: "asc" },
  { createdAt: "asc" },
]

/** Single reusable Prisma adapter for lifecycle, bulk, reorder & hard-delete. */
export function createPrismaContentStore<TRow extends ContentRow>(
  db: PrismaClient,
  getDelegate: (client: ContentClient) => PrismaContentDelegate<TRow>,
  options: ContentStoreOptions<TRow>
): ContentStore<TRow> {
  const { entityLabel } = options
  const delegate = getDelegate(db)
  const activeOrderBy = options.activeOrderBy ?? DEFAULT_ACTIVE_ORDER_BY

  async function updateWithConcurrencyGuard(
    id: string,
    data: Record<string, unknown>,
    expectedStatus?: Status
  ): Promise<TRow> {
    try {
      const { count } = await delegate.updateMany({
        where: {
          id,
          deletedAt: null,
          ...(expectedStatus ? { status: expectedStatus } : {}),
        },
        data,
      })
      if (count === 0) {
        throw new ServiceError(
          "CONFLICT",
          `This ${entityLabel} changed in another tab. Refresh and try again.`
        )
      }
      const row = await delegate.findUnique({ where: { id } })
      if (!row) {
        throw new ServiceError("NOT_FOUND", `${entityLabel} not found.`)
      }
      return row
    } catch (error) {
      if (error instanceof ServiceError) throw error
      mapPrismaWriteError(error, { entityLabel })
    }
  }

  return {
    entityLabel,
    delegate,
    activeOrderBy,
    ...(options.findSlugOwner ? { findSlugOwner: options.findSlugOwner } : {}),
    validateMediaRefs: createMediaRefValidator(db),

    findById(id) {
      return delegate.findFirst({ where: { id, deletedAt: null } })
    },
    updateStatus(id, data, expectedStatus) {
      return updateWithConcurrencyGuard(id, { ...data }, expectedStatus)
    },
    findManyByIds(ids) {
      return delegate.findMany({
        where: { id: { in: [...ids] }, deletedAt: null },
      })
    },
    async updateManyStatus(ids, data) {
      const idList = [...ids]
      return db.$transaction(async (tx) => {
        const txDelegate = getDelegate(tx)
        if (data.publishedAt) {
          await txDelegate.updateMany({
            where: {
              id: { in: idList },
              deletedAt: null,
              publishedAt: { not: null },
            },
            data: { status: data.status },
          })
          await txDelegate.updateMany({
            where: { id: { in: idList }, deletedAt: null, publishedAt: null },
            data: { status: data.status, publishedAt: data.publishedAt },
          })
        } else {
          await txDelegate.updateMany({
            where: { id: { in: idList }, deletedAt: null },
            data: { status: data.status },
          })
        }
        return txDelegate.findMany({ where: { id: { in: idList } } })
      })
    },
    findByIdIncludingDeleted(id) {
      return delegate.findUnique({ where: { id } })
    },
    getConfirmationText: options.getConfirmationText,
    async deleteById(id) {
      try {
        await delegate.delete({ where: { id } })
      } catch (error) {
        mapPrismaWriteError(error, { entityLabel })
      }
    },
    async listActiveIds() {
      const rows = await delegate.findMany({
        where: { deletedAt: null },
        orderBy: activeOrderBy,
      })
      return rows.map((row) => row.id)
    },
    async applyOrders(ordered: readonly ReorderEntry[]) {
      return db.$transaction(async (tx) => {
        const txDelegate = getDelegate(tx)
        const updated: TRow[] = []
        for (const { id, order } of ordered) {
          await txDelegate.updateMany({
            where: { id, deletedAt: null },
            data: { order },
          })
        }
        const rank = new Map(ordered.map((item, index) => [item.id, index]))
        const rows = await txDelegate.findMany({
          where: { id: { in: ordered.map((item) => item.id) } },
        })
        return rows.sort(
          (a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
        )
      })
    },
    async nextOrder() {
      const max = await delegate.aggregate({
        where: { deletedAt: null },
        _max: { order: true },
      })
      return (max._max.order ?? -1) + 1
    },
    async createRow(data) {
      try {
        return await delegate.create({ data })
      } catch (error) {
        mapPrismaWriteError(error, { entityLabel })
      }
    },
    updateRow(id, data, expectedStatus) {
      return updateWithConcurrencyGuard(id, data, expectedStatus)
    },
    countWhere(where) {
      return delegate.count({ where })
    },
    async countByStatus() {
      const groups = await delegate.groupBy({
        by: ["status"],
        where: { deletedAt: null },
        _count: { _all: true },
      })
      const counts: ContentStatusCounts = {
        ALL: 0,
        DRAFT: 0,
        PUBLISHED: 0,
        ARCHIVED: 0,
      }
      for (const group of groups) {
        counts[group.status] = group._count._all
        counts.ALL += group._count._all
      }
      return counts
    },
  }
}

export interface AdminListConfig<TRow extends ContentRow, TDomain> {
  queryOptions: ListQueryOptions
  /** Builds the Prisma `OR` clause for `query.search` (empty/undefined when no search). */
  buildSearchWhere?: (search: string) => Record<string, unknown>[] | undefined
  /** Extra deterministic tie-breakers appended after the primary sort. */
  tieBreakers?: Record<string, unknown>[]
  mapRow: (row: TRow) => TDomain
}

export async function listAdminContent<TRow extends ContentRow, TDomain>(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput,
  store: ContentStore<TRow>,
  config: AdminListConfig<TRow, TDomain>
): Promise<AdminContentListResult<TDomain>> {
  assertAdmin(actor)
  const query = parseListSearchParams(rawParams, config.queryOptions)
  const where: Record<string, unknown> = { deletedAt: null }
  if (query.status) where.status = query.status
  const searchOr = query.search
    ? config.buildSearchWhere?.(query.search)
    : undefined
  if (searchOr && searchOr.length > 0) where.OR = searchOr

  const [total, counts] = await Promise.all([
    store.countWhere(where),
    store.countByStatus(),
  ])
  const window = paginateWindow(query.page, query.pageSize, total)
  const orderBy: Record<string, unknown>[] = [
    { [query.sortBy]: query.sortDir },
    ...(config.tieBreakers ?? [{ order: "asc" }]),
    { id: "asc" },
  ]
  const rows = window.outOfRange
    ? []
    : await store.delegate.findMany({
        where,
        orderBy,
        skip: window.skip,
        take: window.take,
      })

  return {
    query,
    result: toPaginated(
      rows.map(config.mapRow),
      total,
      query.page,
      query.pageSize
    ),
    counts,
    outOfRange: window.outOfRange,
  }
}

export async function getContentItemForAdmin<TRow extends ContentRow, TDomain>(
  actor: Actor | null | undefined,
  id: string,
  store: ContentStore<TRow>,
  mapRow: (row: TRow) => TDomain
): Promise<TDomain | null> {
  assertAdmin(actor)
  const row = await store.findById(id)
  return row ? mapRow(row) : null
}

export interface WriteContentConfig<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain,
> {
  schema: { parse(value: unknown): TInput }
  hasPublishedAt?: boolean
  mapRow: (row: TRow) => TDomain
  /** Extra Prisma fields derived from validated input (everything except status). */
  toData: (input: TInput) => Record<string, unknown>
  /** Optional Media FKs to verify against non-deleted `Media` rows + MIME kind. */
  mediaRefs?: (input: TInput) => MediaRefCheck[]
}

async function assertMediaRefsValid<
  TRow extends ContentRow,
  TInput extends { status: Status },
>(
  store: ContentStore<TRow>,
  config: WriteContentConfig<TRow, TInput, unknown>,
  input: TInput
): Promise<void> {
  if (config.mediaRefs && store.validateMediaRefs) {
    await store.validateMediaRefs(config.mediaRefs(input))
  }
}

const SLUG_CONFLICT_MESSAGE =
  "This slug is already in use. Choose a different slug."

async function assertSlugAvailable<TRow extends ContentRow>(
  store: ContentStore<TRow>,
  slug: string | undefined,
  excludeId?: string
): Promise<void> {
  if (slug === undefined || !store.findSlugOwner) return
  const owner = await store.findSlugOwner(slug, excludeId)
  if (owner) {
    throw new ServiceError("CONFLICT", SLUG_CONFLICT_MESSAGE, {
      fieldErrors: { slug: [SLUG_CONFLICT_MESSAGE] },
    })
  }
}

export async function createContentItem<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain,
>(
  actor: Actor | null | undefined,
  rawInput: unknown,
  store: ContentStore<TRow>,
  config: WriteContentConfig<TRow, TInput, TDomain>,
  clock: Clock = systemClock
): Promise<TDomain> {
  assertAdmin(actor)
  const input = config.schema.parse(rawInput)
  await assertMediaRefsValid(store, config, input)
  const slug = (input as { slug?: string }).slug
  await assertSlugAvailable(store, slug)

  const order = await store.nextOrder()
  const explicitPublishedAt = (input as { publishedAt?: Date | null })
    .publishedAt
  const publishedAt =
    config.hasPublishedAt && input.status === "PUBLISHED"
      ? (explicitPublishedAt ?? clock.now())
      : config.hasPublishedAt
        ? null
        : undefined

  const row = await store.createRow({
    ...config.toData(input),
    status: input.status,
    order,
    ...(publishedAt !== undefined ? { publishedAt } : {}),
  })
  return config.mapRow(row)
}

export async function updateContentItem<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain,
>(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  store: ContentStore<TRow>,
  config: WriteContentConfig<TRow, TInput, TDomain>,
  clock: Clock = systemClock
): Promise<{ before: TDomain; after: TDomain }> {
  assertAdmin(actor)
  const input = config.schema.parse(rawInput)
  const existing = await store.findById(id)
  if (!existing) {
    throw new ServiceError(
      "NOT_FOUND",
      `${store.entityLabel.charAt(0).toUpperCase()}${store.entityLabel.slice(1)} not found.`
    )
  }

  if (existing.status === "ARCHIVED" && input.status !== "ARCHIVED") {
    throw new ServiceError(
      "CONFLICT",
      `Restore this archived ${store.entityLabel} from the list before changing its status.`,
      { fieldErrors: { status: ["Restore archived items first."] } }
    )
  }

  await assertMediaRefsValid(store, config, input)

  const slug = (input as { slug?: string }).slug
  const existingSlug = (existing as { slug?: string }).slug
  // Skip a DB round-trip when the slug did not change (and self-collision is impossible).
  if (slug !== existingSlug) {
    await assertSlugAvailable(store, slug, id)
  }

  let publishedAt: Date | null | undefined
  if (config.hasPublishedAt) {
    publishedAt = existing.publishedAt ?? null
    if (input.status === "PUBLISHED" && publishedAt === null) {
      publishedAt =
        (input as { publishedAt?: Date | null }).publishedAt ?? clock.now()
    }
  }

  const updated = await store.updateRow(
    id,
    {
      ...config.toData(input),
      status: input.status,
      ...(publishedAt !== undefined ? { publishedAt } : {}),
    },
    existing.status
  )

  return {
    before: config.mapRow(existing),
    after: config.mapRow(updated),
  }
}

/** Case-insensitive `contains` clauses for text columns. */
export function textSearchClauses(
  search: string,
  fields: readonly string[]
): Record<string, unknown>[] {
  return fields.map((field) => ({
    [field]: { contains: search, mode: "insensitive" },
  }))
}
