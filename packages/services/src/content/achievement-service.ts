import {
  getPrisma,
  toAchievement,
  type PrismaClient,
  type AchievementRow,
} from "@workspace/db"
import {
  achievementInputSchema,
  type Actor,
  type ListQueryOptions,
  type Achievement,
  type AchievementInput,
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

export const ACHIEVEMENT_ENTITY = "Achievement"

export const ACHIEVEMENT_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "order",
    "title",
    "issuer",
    "achievedOn",
    "status",
    "createdAt",
    "updatedAt",
  ],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type AchievementStatusCounts = ContentStatusCounts
export type AdminAchievementsListResult = AdminContentListResult<Achievement>
export type AchievementLifecycleRepo = ContentLifecycleRepo<AchievementRow>

const SEARCH_FIELDS = ["title", "issuer", "description"] as const

function toWriteData(input: AchievementInput): Record<string, unknown> {
  return {
    title: input.title,
    issuer: input.issuer,
    description: input.description,
    achievedOn: input.achievedOn,
    url: input.url,
  }
}

const module = defineContentModule(getPrisma, (client) => client.achievement, {
  entityLabel: "achievement",
  getConfirmationText: (row) => row.title,
  queryOptions: ACHIEVEMENT_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toAchievement,
  schema: achievementInputSchema,
  hasPublishedAt: false,
  toData: toWriteData,
})

export function createAchievementStore(
  db: PrismaClient = getPrisma()
): ContentStore<AchievementRow> {
  return module.store(db)
}

export function createAchievementRepository(
  db: PrismaClient = getPrisma()
): AchievementLifecycleRepo {
  return module.repository(db)
}

export function countAchievementsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<AchievementStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminAchievements(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminAchievementsListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getAchievementForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Achievement | null> {
  return module.getForAdmin(actor, id, db)
}

export function createAchievement(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Achievement> {
  return module.create(actor, rawInput, db, clock)
}

export function updateAchievement(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Achievement; after: Achievement }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published awards & recognitions in display order. */
export async function listPublicAchievements(
  db: PrismaClient = getPrisma()
): Promise<Achievement[]> {
  const rows = await db.achievement.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [
      { order: "asc" },
      { achievedOn: { sort: "desc", nulls: "last" } },
      { id: "asc" },
    ],
  })
  return rows.map(toAchievement)
}
