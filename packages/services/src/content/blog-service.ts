import {
  getPrisma,
  toBlog,
  type PrismaClient,
  type BlogRow,
} from "@workspace/db"
import {
  blogInputSchema,
  readingTimeFromContent,
  type Actor,
  type ListQueryOptions,
  type Blog,
  type BlogInput,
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

export const BLOG_ENTITY = "Blog"

export const BLOG_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "updatedAt",
    "publishedAt",
    "title",
    "readingTime",
    "status",
    "order",
    "createdAt",
  ],
  defaultSort: "updatedAt",
  defaultDir: "desc",
} as const satisfies ListQueryOptions

export type BlogStatusCounts = ContentStatusCounts
export type AdminBlogsListResult = AdminContentListResult<Blog>
export type BlogLifecycleRepo = ContentLifecycleRepo<BlogRow>

const SEARCH_FIELDS = ["title", "excerpt", "content"] as const

function toWriteData(input: BlogInput): Record<string, unknown> {
  return {
    slug: input.slug,
    title: input.title,
    excerpt: input.excerpt,
    content: input.content,
    tags: input.tags,
    coverMediaId: input.coverMediaId,
    readingTime: readingTimeFromContent(input.content),
  }
}

const module = defineContentModule(getPrisma, (client) => client.blog, {
  entityLabel: "blog post",
  getConfirmationText: (row) => row.title,
  queryOptions: BLOG_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toBlog,
  schema: blogInputSchema,
  hasPublishedAt: true,
  makeSlugLookup: (db) => (slug, excludeId) =>
    db.blog.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    }),
  toData: toWriteData,
  mediaRefs: (input) => [
    { field: "coverMediaId", id: input.coverMediaId, kind: "image" },
  ],
})

export function createBlogStore(
  db: PrismaClient = getPrisma()
): ContentStore<BlogRow> {
  return module.store(db)
}

export function createBlogRepository(
  db: PrismaClient = getPrisma()
): BlogLifecycleRepo {
  return module.repository(db)
}

export function countBlogsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<BlogStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminBlogs(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminBlogsListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getBlogForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Blog | null> {
  return module.getForAdmin(actor, id, db)
}

export function createBlog(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Blog> {
  return module.create(actor, rawInput, db, clock)
}

export function updateBlog(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Blog; after: Blog }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published blog posts, newest first. */
export async function listPublicBlogs(
  db: PrismaClient = getPrisma()
): Promise<Blog[]> {
  const rows = await db.blog.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [
      { publishedAt: { sort: "desc", nulls: "last" } },
      { order: "asc" },
      { id: "asc" },
    ],
  })
  return rows.map(toBlog)
}
