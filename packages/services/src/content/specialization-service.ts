import {
  getPrisma,
  toSpecialization,
  type PrismaClient,
  type SpecializationRow,
} from "@workspace/db"
import {
  specializationInputSchema,
  type Actor,
  type ListQueryOptions,
  type Specialization,
  type SpecializationInput,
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

export const SPECIALIZATION_ENTITY = "Specialization"

export const SPECIALIZATION_LIST_QUERY_OPTIONS = {
  allowedSorts: ["order", "title", "status", "createdAt", "updatedAt"],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type SpecializationStatusCounts = ContentStatusCounts
export type AdminSpecializationsListResult =
  AdminContentListResult<Specialization>
export type SpecializationLifecycleRepo =
  ContentLifecycleRepo<SpecializationRow>

const SEARCH_FIELDS = ["title", "eyebrow", "description"] as const

function toWriteData(input: SpecializationInput): Record<string, unknown> {
  return {
    slug: input.slug,
    eyebrow: input.eyebrow,
    title: input.title,
    description: input.description,
    icon: input.icon,
    visual: input.visual,
    tags: input.tags,
    wide: input.wide,
    flagship: input.flagship,
  }
}

const module = defineContentModule(
  getPrisma,
  (client) => client.specialization,
  {
    entityLabel: "specialization",
    getConfirmationText: (row) => row.title,
    queryOptions: SPECIALIZATION_LIST_QUERY_OPTIONS,
    searchFields: SEARCH_FIELDS,
    mapRow: toSpecialization,
    schema: specializationInputSchema,
    hasPublishedAt: false,
    makeSlugLookup: (db) => (slug, excludeId) =>
      db.specialization.findFirst({
        where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
        select: { id: true },
      }),
    toData: toWriteData,
  }
)

export function createSpecializationStore(
  db: PrismaClient = getPrisma()
): ContentStore<SpecializationRow> {
  return module.store(db)
}

export function createSpecializationRepository(
  db: PrismaClient = getPrisma()
): SpecializationLifecycleRepo {
  return module.repository(db)
}

export function countSpecializationsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<SpecializationStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminSpecializations(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminSpecializationsListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getSpecializationForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Specialization | null> {
  return module.getForAdmin(actor, id, db)
}

export function createSpecialization(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Specialization> {
  return module.create(actor, rawInput, db, clock)
}

export function updateSpecialization(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Specialization; after: Specialization }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published research areas in display order. */
export async function listPublicSpecializations(
  db: PrismaClient = getPrisma()
): Promise<Specialization[]> {
  const rows = await db.specialization.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  })
  return rows.map(toSpecialization)
}
