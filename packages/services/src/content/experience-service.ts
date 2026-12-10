import {
  getPrisma,
  toExperience,
  type PrismaClient,
  type ExperienceRow,
} from "@workspace/db"
import {
  experienceInputSchema,
  type Actor,
  type ListQueryOptions,
  type Experience,
  type ExperienceInput,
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

export const EXPERIENCE_ENTITY = "Experience"

export const EXPERIENCE_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "order",
    "role",
    "organization",
    "startDate",
    "status",
    "createdAt",
    "updatedAt",
  ],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type ExperienceStatusCounts = ContentStatusCounts
export type AdminExperiencesListResult = AdminContentListResult<Experience>
export type ExperienceLifecycleRepo = ContentLifecycleRepo<ExperienceRow>

const SEARCH_FIELDS = [
  "role",
  "organization",
  "department",
  "description",
] as const

function toWriteData(input: ExperienceInput): Record<string, unknown> {
  return {
    role: input.role,
    organization: input.organization,
    department: input.department,
    location: input.location,
    employmentType: input.employmentType,
    startDate: input.startDate,
    isCurrent: input.isCurrent,
    description: input.description,
    highlights: input.highlights,
    endDate: input.isCurrent ? null : input.endDate,
  }
}

const module = defineContentModule(getPrisma, (client) => client.experience, {
  entityLabel: "experience entry",
  getConfirmationText: (row) => row.role,
  queryOptions: EXPERIENCE_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toExperience,
  schema: experienceInputSchema,
  hasPublishedAt: false,
  toData: toWriteData,
})

export function createExperienceStore(
  db: PrismaClient = getPrisma()
): ContentStore<ExperienceRow> {
  return module.store(db)
}

export function createExperienceRepository(
  db: PrismaClient = getPrisma()
): ExperienceLifecycleRepo {
  return module.repository(db)
}

export function countExperiencesByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<ExperienceStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminExperiences(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminExperiencesListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getExperienceForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Experience | null> {
  return module.getForAdmin(actor, id, db)
}

export function createExperience(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Experience> {
  return module.create(actor, rawInput, db, clock)
}

export function updateExperience(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Experience; after: Experience }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published roles (current first, then display order). */
export async function listPublicExperiences(
  db: PrismaClient = getPrisma()
): Promise<Experience[]> {
  const rows = await db.experience.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [
      { isCurrent: "desc" },
      { order: "asc" },
      { startDate: "desc" },
      { id: "asc" },
    ],
  })
  return rows.map(toExperience)
}
