import {
  getPrisma,
  toPublication,
  type Prisma,
  type PrismaClient,
  type PublicationRow,
} from "@workspace/db"
import {
  publicationInputSchema,
  parseListSearchParams,
  type Actor,
  type ListQueryOptions,
  type Paginated,
  type ParsedListQuery,
  type Publication,
  type SearchParamsInput,
  type Status,
} from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import { mapPrismaWriteError } from "../crud/prisma-errors"
import { paginateWindow, toPaginated } from "../crud/pagination"
import type { BulkTransitionRepo } from "../crud/bulk"
import type { HardDeleteRepo, StatusTransitionRepo } from "../crud/lifecycle"
import type { ReorderRepo } from "../crud/reorder"

export const PUBLICATION_ENTITY = "Publication"

export const PUBLICATION_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "year",
    "title",
    "venue",
    "type",
    "status",
    "order",
    "createdAt",
    "updatedAt",
    "publishedAt",
  ],
  defaultSort: "year",
  defaultDir: "desc",
} as const satisfies ListQueryOptions

export interface PublicationStatusCounts {
  ALL: number
  DRAFT: number
  PUBLISHED: number
  ARCHIVED: number
}

export interface AdminPublicationListResult {
  query: ParsedListQuery
  result: Paginated<Publication>
  counts: PublicationStatusCounts
  /** True when `query.page` exceeded the last page for non-empty results. */
  outOfRange: boolean
}

export type PublicationLifecycleRepo = StatusTransitionRepo<PublicationRow> &
  BulkTransitionRepo<PublicationRow> &
  HardDeleteRepo<PublicationRow> &
  ReorderRepo<PublicationRow>

const SLUG_CONFLICT_MESSAGE =
  "This slug is already in use. Choose a different slug."

async function assertSlugAvailable(
  db: PrismaClient,
  slug: string,
  excludeId?: string
): Promise<void> {
  const existing = await db.publication.findFirst({
    where: {
      slug,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  })
  if (existing) {
    throw new ServiceError("CONFLICT", SLUG_CONFLICT_MESSAGE, {
      fieldErrors: { slug: [SLUG_CONFLICT_MESSAGE] },
    })
  }
}

/** Prisma adapter for all Step 4 lifecycle / bulk / reorder / hard-delete runners. */
export function createPublicationRepository(
  db: PrismaClient = getPrisma()
): PublicationLifecycleRepo {
  return {
    async findById(id) {
      return db.publication.findFirst({ where: { id, deletedAt: null } })
    },
    async updateStatus(id, data) {
      try {
        return await db.publication.update({ where: { id }, data })
      } catch (error) {
        mapPrismaWriteError(error, { entityLabel: "publication" })
      }
    },
    async findManyByIds(ids) {
      return db.publication.findMany({
        where: { id: { in: [...ids] }, deletedAt: null },
      })
    },
    async updateManyStatus(ids, data) {
      const idList = [...ids]
      return db.$transaction(async (tx) => {
        if (data.publishedAt) {
          // First-publish invariant: never overwrite an existing publishedAt.
          await tx.publication.updateMany({
            where: {
              id: { in: idList },
              deletedAt: null,
              publishedAt: { not: null },
            },
            data: { status: data.status },
          })
          await tx.publication.updateMany({
            where: { id: { in: idList }, deletedAt: null, publishedAt: null },
            data: { status: data.status, publishedAt: data.publishedAt },
          })
        } else {
          await tx.publication.updateMany({
            where: { id: { in: idList }, deletedAt: null },
            data: { status: data.status },
          })
        }
        return tx.publication.findMany({ where: { id: { in: idList } } })
      })
    },
    async findByIdIncludingDeleted(id) {
      return db.publication.findUnique({ where: { id } })
    },
    getConfirmationText(row) {
      return row.title
    },
    async deleteById(id) {
      try {
        await db.publication.delete({ where: { id } })
      } catch (error) {
        mapPrismaWriteError(error, { entityLabel: "publication" })
      }
    },
    async listActiveIds() {
      const rows = await db.publication.findMany({
        where: { deletedAt: null },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      })
      return rows.map((row) => row.id)
    },
    async applyOrders(ordered) {
      return db.$transaction(
        ordered.map(({ id, order }) =>
          db.publication.update({ where: { id }, data: { order } })
        )
      )
    },
  }
}

export async function countPublicationsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<PublicationStatusCounts> {
  assertAdmin(actor)
  const groups = await db.publication.groupBy({
    by: ["status"],
    where: { deletedAt: null },
    _count: { _all: true },
  })
  const counts: PublicationStatusCounts = {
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
}

function buildAdminWhere(query: ParsedListQuery): Prisma.PublicationWhereInput {
  const where: Prisma.PublicationWhereInput = { deletedAt: null }
  if (query.status) where.status = query.status
  if (query.search) {
    const contains = query.search
    where.OR = [
      { title: { contains, mode: "insensitive" } },
      { venue: { contains, mode: "insensitive" } },
      { publisher: { contains, mode: "insensitive" } },
      { doi: { contains, mode: "insensitive" } },
      { abstract: { contains, mode: "insensitive" } },
    ]
  }
  return where
}

export async function listAdminPublications(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminPublicationListResult> {
  assertAdmin(actor)
  const query = parseListSearchParams(rawParams, PUBLICATION_LIST_QUERY_OPTIONS)
  const where = buildAdminWhere(query)
  const [total, counts] = await Promise.all([
    db.publication.count({ where }),
    countPublicationsByStatus(actor, db),
  ])
  const window = paginateWindow(query.page, query.pageSize, total)
  const orderBy: Prisma.PublicationOrderByWithRelationInput[] = [
    { [query.sortBy]: query.sortDir },
    { order: "asc" },
    { id: "asc" },
  ]
  const rows = window.outOfRange
    ? []
    : await db.publication.findMany({
        where,
        orderBy,
        skip: window.skip,
        take: window.take,
      })

  return {
    query,
    result: toPaginated(
      rows.map(toPublication),
      total,
      query.page,
      query.pageSize
    ),
    counts,
    outOfRange: window.outOfRange,
  }
}

export async function getPublicationForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Publication | null> {
  assertAdmin(actor)
  const row = await db.publication.findFirst({ where: { id, deletedAt: null } })
  return row ? toPublication(row) : null
}

export async function createPublication(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<Publication> {
  assertAdmin(actor)
  const input = publicationInputSchema.parse(rawInput)
  await assertSlugAvailable(db, input.slug)

  const maxOrder = await db.publication.aggregate({
    where: { deletedAt: null },
    _max: { order: true },
  })
  const publishedAt =
    input.status === "PUBLISHED" ? (input.publishedAt ?? clock.now()) : null

  try {
    const row = await db.publication.create({
      data: {
        slug: input.slug,
        title: input.title,
        venue: input.venue,
        publisher: input.publisher,
        type: input.type,
        year: input.year,
        authors: input.authors,
        topics: input.topics,
        abstract: input.abstract,
        doi: input.doi,
        url: input.url,
        scholarUrl: input.scholarUrl,
        isReview: input.isReview,
        status: input.status,
        publishedAt,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    })
    return toPublication(row)
  } catch (error) {
    mapPrismaWriteError(error, { entityLabel: "publication" })
  }
}

export async function updatePublication(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<Publication> {
  assertAdmin(actor)
  const input = publicationInputSchema.parse(rawInput)
  const existing = await db.publication.findFirst({
    where: { id, deletedAt: null },
  })
  if (!existing) {
    throw new ServiceError("NOT_FOUND", "Publication not found.")
  }

  if (existing.status === "ARCHIVED" && input.status !== "ARCHIVED") {
    throw new ServiceError(
      "CONFLICT",
      "Restore this archived publication from the list before changing its status.",
      { fieldErrors: { status: ["Restore archived items first."] } }
    )
  }

  await assertSlugAvailable(db, input.slug, id)

  // First-publish timestamp is immutable once set; unpublishing keeps it.
  let publishedAt: Date | null = existing.publishedAt
  if (input.status === "PUBLISHED" && publishedAt === null) {
    publishedAt = input.publishedAt ?? clock.now()
  }

  try {
    const row = await db.publication.update({
      where: { id: existing.id },
      data: {
        slug: input.slug,
        title: input.title,
        venue: input.venue,
        publisher: input.publisher,
        type: input.type,
        year: input.year,
        authors: input.authors,
        topics: input.topics,
        abstract: input.abstract,
        doi: input.doi,
        url: input.url,
        scholarUrl: input.scholarUrl,
        isReview: input.isReview,
        status: input.status,
        publishedAt,
      },
    })
    return toPublication(row)
  } catch (error) {
    mapPrismaWriteError(error, { entityLabel: "publication" })
  }
}

/** Public selector: only live, published publications (newest year first). */
export async function listPublicPublications(
  options: { type?: Publication["type"]; topic?: string } = {},
  db: PrismaClient = getPrisma()
): Promise<Publication[]> {
  const where: Prisma.PublicationWhereInput = {
    status: "PUBLISHED" satisfies Status,
    deletedAt: null,
    ...(options.type ? { type: options.type } : {}),
    ...(options.topic ? { topics: { has: options.topic } } : {}),
  }
  const rows = await db.publication.findMany({
    where,
    orderBy: [{ year: "desc" }, { order: "asc" }, { id: "asc" }],
  })
  return rows.map(toPublication)
}
