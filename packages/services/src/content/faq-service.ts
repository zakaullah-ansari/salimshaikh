import { getPrisma, toFaq, type PrismaClient, type FaqRow } from "@workspace/db"
import {
  faqInputSchema,
  type Actor,
  type ListQueryOptions,
  type Faq,
  type FaqInput,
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

export const FAQ_ENTITY = "Faq"

export const FAQ_LIST_QUERY_OPTIONS = {
  allowedSorts: ["order", "question", "status", "createdAt", "updatedAt"],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type FaqStatusCounts = ContentStatusCounts
export type AdminFaqsListResult = AdminContentListResult<Faq>
export type FaqLifecycleRepo = ContentLifecycleRepo<FaqRow>

const SEARCH_FIELDS = ["question", "answer"] as const

function toWriteData(input: FaqInput): Record<string, unknown> {
  return {
    question: input.question,
    answer: input.answer,
  }
}

const module = defineContentModule(getPrisma, (client) => client.faq, {
  entityLabel: "FAQ",
  getConfirmationText: (row) => row.question,
  queryOptions: FAQ_LIST_QUERY_OPTIONS,
  searchFields: SEARCH_FIELDS,
  mapRow: toFaq,
  schema: faqInputSchema,
  hasPublishedAt: false,
  toData: toWriteData,
})

export function createFaqStore(
  db: PrismaClient = getPrisma()
): ContentStore<FaqRow> {
  return module.store(db)
}

export function createFaqRepository(
  db: PrismaClient = getPrisma()
): FaqLifecycleRepo {
  return module.repository(db)
}

export function countFaqsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<FaqStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminFaqs(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminFaqsListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getFaqForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Faq | null> {
  return module.getForAdmin(actor, id, db)
}

export function createFaq(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Faq> {
  return module.create(actor, rawInput, db, clock)
}

export function updateFaq(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Faq; after: Faq }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published FAQs in display order. */
export async function listPublicFaqs(
  db: PrismaClient = getPrisma()
): Promise<Faq[]> {
  const rows = await db.faq.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  })
  return rows.map(toFaq)
}
