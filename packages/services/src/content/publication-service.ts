import {
  getPrisma,
  toPublication,
  type PrismaClient,
  type PublicationRow,
} from "@workspace/db"
import {
  publicationInputSchema,
  type Actor,
  type ListQueryOptions,
  type Publication,
  type PublicationInput,
  type SearchParamsInput,
} from "@workspace/schemas"
import { assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import {
  createContentItem,
  createPrismaContentStore,
  getContentItemForAdmin,
  listAdminContent,
  textSearchClauses,
  updateContentItem,
  type AdminContentListResult,
  type ContentLifecycleRepo,
  type ContentStatusCounts,
  type ContentStore,
} from "../crud/content-service"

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

export type PublicationStatusCounts = ContentStatusCounts
export type AdminPublicationListResult = AdminContentListResult<Publication>
export type PublicationLifecycleRepo = ContentLifecycleRepo<PublicationRow>

const SEARCH_FIELDS = [
  "title",
  "venue",
  "publisher",
  "doi",
  "abstract",
] as const

function toWriteData(input: PublicationInput): Record<string, unknown> {
  return {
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
  }
}

export function createPublicationStore(
  db: PrismaClient = getPrisma()
): ContentStore<PublicationRow> {
  return createPrismaContentStore(db, (client) => client.publication, {
    entityLabel: "publication",
    getConfirmationText: (row) => row.title,
    findSlugOwner: (slug, excludeId) =>
      db.publication.findFirst({
        where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
        select: { id: true },
      }),
  })
}

export function createPublicationRepository(
  db: PrismaClient = getPrisma()
): PublicationLifecycleRepo {
  return createPublicationStore(db)
}

export async function countPublicationsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<PublicationStatusCounts> {
  assertAdmin(actor)
  return createPublicationStore(db).countByStatus()
}

export function listAdminPublications(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminPublicationListResult> {
  return listAdminContent(actor, rawParams, createPublicationStore(db), {
    queryOptions: PUBLICATION_LIST_QUERY_OPTIONS,
    buildSearchWhere: (search) => textSearchClauses(search, SEARCH_FIELDS),
    mapRow: toPublication,
  })
}

export async function getPublicationForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Publication | null> {
  return getContentItemForAdmin(
    actor,
    id,
    createPublicationStore(db),
    toPublication
  )
}

export function createPublication(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<Publication> {
  return createContentItem(
    actor,
    rawInput,
    createPublicationStore(db),
    {
      schema: publicationInputSchema,
      hasPublishedAt: true,
      mapRow: toPublication,
      toData: toWriteData,
    },
    clock
  )
}

export function updatePublication(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<{ before: Publication; after: Publication }> {
  return updateContentItem(
    actor,
    id,
    rawInput,
    createPublicationStore(db),
    {
      schema: publicationInputSchema,
      hasPublishedAt: true,
      mapRow: toPublication,
      toData: toWriteData,
    },
    clock
  )
}

/** Public selector: only live, published publications (newest year first). */
export async function listPublicPublications(
  options: { type?: Publication["type"]; topic?: string } = {},
  db: PrismaClient = getPrisma()
): Promise<Publication[]> {
  const rows = await db.publication.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      ...(options.type ? { type: options.type } : {}),
      ...(options.topic ? { topics: { has: options.topic } } : {}),
    },
    orderBy: [{ year: "desc" }, { order: "asc" }, { id: "asc" }],
  })
  return rows.map(toPublication)
}
