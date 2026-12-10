import {
  getPrisma,
  toEducation,
  type PrismaClient,
  type EducationRow,
} from "@workspace/db"
import {
  educationInputSchema,
  type Actor,
  type ListQueryOptions,
  type Education,
  type EducationInput,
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

export const EDUCATION_ENTITY = "Education"

export const EDUCATION_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "order",
    "degree",
    "institution",
    "year",
    "status",
    "createdAt",
    "updatedAt",
  ],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type EducationStatusCounts = ContentStatusCounts
export type AdminEducationListResult = AdminContentListResult<Education>
export type EducationLifecycleRepo = ContentLifecycleRepo<EducationRow>

const SEARCH_FIELDS = ["degree", "field", "institution", "thesis"] as const

function toWriteData(input: EducationInput): Record<string, unknown> {
  return {
    degree: input.degree,
    field: input.field,
    institution: input.institution,
    year: input.year,
    awardedOn: input.awardedOn,
    thesis: input.thesis,
    isDoctorate: input.isDoctorate,
  }
}

const module = defineContentModule(getPrisma, (client) => client.education, {
  entityLabel: "education entry",
  getConfirmationText: (row) => row.degree,
  queryOptions: EDUCATION_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toEducation,
  schema: educationInputSchema,
  hasPublishedAt: false,
  toData: toWriteData,
})

export function createEducationStore(
  db: PrismaClient = getPrisma()
): ContentStore<EducationRow> {
  return module.store(db)
}

export function createEducationRepository(
  db: PrismaClient = getPrisma()
): EducationLifecycleRepo {
  return module.repository(db)
}

export function countEducationByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<EducationStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminEducation(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminEducationListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getEducationForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Education | null> {
  return module.getForAdmin(actor, id, db)
}

export function createEducation(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Education> {
  return module.create(actor, rawInput, db, clock)
}

export function updateEducation(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Education; after: Education }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published degrees (doctorate first, then display order). */
export async function listPublicEducation(
  db: PrismaClient = getPrisma()
): Promise<Education[]> {
  const rows = await db.education.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [{ isDoctorate: "desc" }, { order: "asc" }, { id: "asc" }],
  })
  return rows.map(toEducation)
}
