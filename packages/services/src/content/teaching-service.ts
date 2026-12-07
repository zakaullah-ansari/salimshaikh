import {
  getPrisma,
  toTeaching,
  type PrismaClient,
  type TeachingRow,
} from "@workspace/db"
import {
  teachingInputSchema,
  type Actor,
  type ListQueryOptions,
  type Teaching,
  type TeachingInput,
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

export const TEACHING_ENTITY = "Teaching"

export const TEACHING_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "order",
    "title",
    "category",
    "level",
    "institution",
    "status",
    "createdAt",
    "updatedAt",
  ],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type TeachingStatusCounts = ContentStatusCounts
export type AdminTeachingListResult = AdminContentListResult<Teaching>
export type TeachingLifecycleRepo = ContentLifecycleRepo<TeachingRow>

const SEARCH_FIELDS = [
  "title",
  "category",
  "institution",
  "description",
] as const

function toWriteData(input: TeachingInput): Record<string, unknown> {
  return {
    title: input.title,
    category: input.category,
    level: input.level,
    institution: input.institution,
    description: input.description,
  }
}

const module = defineContentModule(getPrisma, (client) => client.teaching, {
  entityLabel: "course",
  getConfirmationText: (row) => row.title,
  queryOptions: TEACHING_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toTeaching,
  schema: teachingInputSchema,
  hasPublishedAt: false,
  toData: toWriteData,
})

export function createTeachingStore(
  db: PrismaClient = getPrisma()
): ContentStore<TeachingRow> {
  return module.store(db)
}

export function createTeachingRepository(
  db: PrismaClient = getPrisma()
): TeachingLifecycleRepo {
  return module.repository(db)
}

export function countTeachingByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<TeachingStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminTeaching(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminTeachingListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getTeachingForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Teaching | null> {
  return module.getForAdmin(actor, id, db)
}

export function createTeaching(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Teaching> {
  return module.create(actor, rawInput, db, clock)
}

export function updateTeaching(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Teaching; after: Teaching }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published teaching entries in display order. */
export async function listPublicTeaching(
  db: PrismaClient = getPrisma()
): Promise<Teaching[]> {
  const rows = await db.teaching.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [{ order: "asc" }, { level: "asc" }, { id: "asc" }],
  })
  return rows.map(toTeaching)
}
