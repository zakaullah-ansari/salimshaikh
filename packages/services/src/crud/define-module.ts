import type { PrismaClient } from "@workspace/db"
import type {
  Actor,
  ListQueryOptions,
  SearchParamsInput,
  Status,
} from "@workspace/schemas"
import { assertAdmin } from "../errors"
import type { MediaRefCheck } from "./media-refs"
import { systemClock, type Clock } from "../ports"
import {
  createContentItem,
  createPrismaContentStore,
  getContentItemForAdmin,
  listAdminContent,
  textSearchClauses,
  updateContentItem,
  type AdminContentListResult,
  type ContentClient,
  type ContentLifecycleRepo,
  type ContentRow,
  type ContentStatusCounts,
  type ContentStore,
  type PrismaContentDelegate,
  type SlugOwnerLookup,
} from "./content-service"

export interface ContentModuleDefinition<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain extends { id: string; status: Status },
> {
  /** Audit entity name + cache-module key, e.g. `"Blog"` / `"blogs"`. */
  entityLabel: string
  getConfirmationText: (row: TRow) => string
  queryOptions: ListQueryOptions
  searchFields: readonly string[]
  mapRow: (row: TRow) => TDomain
  schema: { parse(value: unknown): TInput }
  toData: (input: TInput) => Record<string, unknown>
  /** Optional Media FKs verified against non-deleted `Media` rows + MIME kind. */
  mediaRefs?: (input: TInput) => MediaRefCheck[]
  /** True only for models with a `publishedAt` column (Publication, Article, Blog). */
  hasPublishedAt?: boolean
  /** Order used by public selectors & reorder compaction. Defaults to order asc, createdAt asc. */
  activeOrderBy?: Record<string, unknown>[]
  /** Deterministic tie-breakers after the primary list sort. */
  tieBreakers?: Record<string, unknown>[]
  /** Globally unique slug lookup; omit for non-slug models. */
  makeSlugLookup?: (db: PrismaClient) => SlugOwnerLookup
  /** Custom search WHERE builder (e.g. array `has` clauses); defaults to case-insensitive contains. */
  buildSearchWhere?: (search: string) => Record<string, unknown>[] | undefined
}

export interface ContentModule<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain extends { id: string; status: Status },
> {
  store(db?: PrismaClient): ContentStore<TRow>
  repository(db?: PrismaClient): ContentLifecycleRepo<TRow>
  countByStatus(
    actor: Actor | null | undefined,
    db?: PrismaClient
  ): Promise<ContentStatusCounts>
  listAdmin(
    actor: Actor | null | undefined,
    rawParams?: SearchParamsInput,
    db?: PrismaClient
  ): Promise<AdminContentListResult<TDomain>>
  getForAdmin(
    actor: Actor | null | undefined,
    id: string,
    db?: PrismaClient
  ): Promise<TDomain | null>
  create(
    actor: Actor | null | undefined,
    rawInput: unknown,
    db?: PrismaClient,
    clock?: Clock
  ): Promise<TDomain>
  update(
    actor: Actor | null | undefined,
    id: string,
    rawInput: unknown,
    db?: PrismaClient,
    clock?: Clock
  ): Promise<{ before: TDomain; after: TDomain }>
}

/**
 * Composes all standard admin service operations for a content model from its
 * schema/config. Domain files supply only model-specific fields + public selectors.
 */
export function defineContentModule<
  TRow extends ContentRow,
  TInput extends { status: Status },
  TDomain extends { id: string; status: Status },
>(
  getDefaultDb: () => PrismaClient,
  getDelegate: (client: ContentClient) => PrismaContentDelegate<TRow>,
  definition: ContentModuleDefinition<TRow, TInput, TDomain>
): ContentModule<TRow, TInput, TDomain> {
  const hasPublishedAt = definition.hasPublishedAt ?? false
  const buildSearchWhere =
    definition.buildSearchWhere ??
    ((search: string) => textSearchClauses(search, definition.searchFields))

  function store(db: PrismaClient = getDefaultDb()): ContentStore<TRow> {
    return createPrismaContentStore(db, getDelegate, {
      entityLabel: definition.entityLabel,
      getConfirmationText: definition.getConfirmationText,
      ...(definition.activeOrderBy
        ? { activeOrderBy: definition.activeOrderBy }
        : {}),
      ...(definition.makeSlugLookup
        ? { findSlugOwner: definition.makeSlugLookup(db) }
        : {}),
    })
  }

  const writeConfig = {
    schema: definition.schema,
    hasPublishedAt,
    mapRow: definition.mapRow,
    toData: definition.toData,
    ...(definition.mediaRefs ? { mediaRefs: definition.mediaRefs } : {}),
  }

  return {
    store,
    repository: (db = getDefaultDb()) => store(db),
    async countByStatus(actor, db = getDefaultDb()) {
      assertAdmin(actor)
      return store(db).countByStatus()
    },
    listAdmin(actor, rawParams = {}, db = getDefaultDb()) {
      return listAdminContent(actor, rawParams, store(db), {
        queryOptions: definition.queryOptions,
        buildSearchWhere,
        ...(definition.tieBreakers
          ? { tieBreakers: definition.tieBreakers }
          : {}),
        mapRow: definition.mapRow,
      })
    },
    getForAdmin(actor, id, db = getDefaultDb()) {
      return getContentItemForAdmin(actor, id, store(db), definition.mapRow)
    },
    create(actor, rawInput, db = getDefaultDb(), clock = systemClock) {
      return createContentItem(actor, rawInput, store(db), writeConfig, clock)
    },
    update(actor, id, rawInput, db = getDefaultDb(), clock = systemClock) {
      return updateContentItem(
        actor,
        id,
        rawInput,
        store(db),
        writeConfig,
        clock
      )
    },
  }
}
