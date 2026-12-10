import {
  getPrisma,
  toCertification,
  type PrismaClient,
  type CertificationRow,
} from "@workspace/db"
import {
  certificationInputSchema,
  type Actor,
  type ListQueryOptions,
  type Certification,
  type CertificationInput,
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

export const CERTIFICATION_ENTITY = "Certification"

export const CERTIFICATION_LIST_QUERY_OPTIONS = {
  allowedSorts: [
    "order",
    "title",
    "issuer",
    "issuedOn",
    "expiresOn",
    "status",
    "createdAt",
    "updatedAt",
  ],
  defaultSort: "order",
  defaultDir: "asc",
} as const satisfies ListQueryOptions

export type CertificationStatusCounts = ContentStatusCounts
export type AdminCertificationsListResult =
  AdminContentListResult<Certification>
export type CertificationLifecycleRepo = ContentLifecycleRepo<CertificationRow>

const SEARCH_FIELDS = [
  "title",
  "issuer",
  "description",
  "credentialId",
] as const

function toWriteData(input: CertificationInput): Record<string, unknown> {
  return {
    title: input.title,
    issuer: input.issuer,
    description: input.description,
    issuedOn: input.issuedOn,
    expiresOn: input.expiresOn,
    credentialId: input.credentialId,
    credentialUrl: input.credentialUrl,
    mediaId: input.mediaId,
  }
}

const module = defineContentModule(
  getPrisma,
  (client) => client.certification,
  {
    entityLabel: "certification",
    getConfirmationText: (row) => row.title,
    queryOptions: CERTIFICATION_LIST_QUERY_OPTIONS,
    searchFields: SEARCH_FIELDS,
    mapRow: toCertification,
    schema: certificationInputSchema,
    hasPublishedAt: false,
    toData: toWriteData,
    mediaRefs: (input) => [
      { field: "mediaId", id: input.mediaId, kind: "any" },
    ],
  }
)

export function createCertificationStore(
  db: PrismaClient = getPrisma()
): ContentStore<CertificationRow> {
  return module.store(db)
}

export function createCertificationRepository(
  db: PrismaClient = getPrisma()
): CertificationLifecycleRepo {
  return module.repository(db)
}

export function countCertificationsByStatus(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<CertificationStatusCounts> {
  return module.countByStatus(actor, db)
}

export function listAdminCertifications(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: PrismaClient = getPrisma()
): Promise<AdminCertificationsListResult> {
  return module.listAdmin(actor, rawParams, db)
}

export function getCertificationForAdmin(
  actor: Actor | null | undefined,
  id: string,
  db: PrismaClient = getPrisma()
): Promise<Certification | null> {
  return module.getForAdmin(actor, id, db)
}

export function createCertification(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<Certification> {
  return module.create(actor, rawInput, db, clock)
}

export function updateCertification(
  actor: Actor | null | undefined,
  id: string,
  rawInput: unknown,
  db: PrismaClient = getPrisma(),
  clock: Clock | undefined = undefined
): Promise<{ before: Certification; after: Certification }> {
  return module.update(actor, id, rawInput, db, clock)
}

/** Public selector: published certifications in display order. */
export async function listPublicCertifications(
  db: PrismaClient = getPrisma()
): Promise<Certification[]> {
  const rows = await db.certification.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    orderBy: [
      { order: "asc" },
      { issuedOn: { sort: "desc", nulls: "last" } },
      { id: "asc" },
    ],
  })
  return rows.map(toCertification)
}
