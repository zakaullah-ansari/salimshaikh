import {
  getPrisma,
  toArticle,
  type PrismaClient,
  type ArticleRow,
} from "@workspace/db"
import {
  articleInputSchema,
  type Actor,
  type ListQueryOptions,
  type Article,
  type ArticleInput,
  type SearchParamsInput,
} from "@workspace/schemas"
import type { Clock } from "../ports"
import type {
  AdminContentListResult,
  ContentLifecycleRepo,
  ContentStatusCounts,
  ContentStore,
} from "../crud/content-service"
import { defineContentModule } from "../crud/define-module"

export const ARTICLE_ENTITY = "Article"

export const ARTICLE_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "updatedAt",
    "publishedAt",
    "title",
    "status",
    "order",
    "createdAt",
  ],
  defaultSort: "updatedAt",
  defaultDir: "desc",
} as const satisfies ListQueryOptions

export type ArticleStatusCounts = ContentStatusCounts
export type AdminArticlesListResult = AdminContentListResult<Article>
export type ArticleLifecycleRepo = ContentLifecycleRepo<ArticleRow>

const SEARCH_FIELDS = ["title", "summary", "content"] as const

function toWriteData(input: ArticleInput): Record<string, unknown> {
  return {
    slug: input.slug,
    title: input.title,
    summary: input.summary,
    content: input.content,
    tags: input.tags,
    url: input.url,
    coverMediaId: input.coverMediaId,
  }
}

const module = defineContentModule(getPrisma, (client) => client.article, {
  entityLabel: "article",
  getConfirmationText: (row) => row.title,
  queryOptions: ARTICLE_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toArticle,
  schema: articleInputSchema,
  hasPublishedAt: true,
  makeSlugLookup: (db) => (slug, excludeId) =>
    db.article.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    }),
  toData: toWriteData,
  mediaRefs: (input) => [
    { field: "coverMediaId", id: input.coverMediaId, kind: "image" },
  ],
})

export function createArticleStore(
  db: PrismaClient = getPrisma()
): ContentStore<ArticleRow> {
  return module.store(db)
}

export function createArticleRepository(
  db: PrismaClient = getPrisma()
): ArticleLifecycleRepo {
  return module.repository(db)
}

export function countArticlesByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<ArticleStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminArticles(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminArticlesListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getArticleForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Article | null> {
  return module.getForAdmin(actor, id, db)
}

export function createArticle(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Article> {
  return module.create(actor, rawInput, db, clock)
}

export function updateArticle(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Article; after: Article }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published scholarly articles, newest first. */
export async function listPublicArticles(
  db: PrismaClient = getPrisma()
): Promise<Article[]> {
  const rows = await db.article.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [
      { publishedAt: { sort: "desc", nulls: "last" } },
      { order: "asc" },
      { id: "asc" },
    ],
  })
  return rows.map(toArticle)
}
