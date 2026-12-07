import "server-only"

import * as React from "react"
import type { Metadata } from "next"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import {
  uuidSchema,
  type Actor,
  type ParsedListQuery,
  type SearchParamsInput,
  type Status,
} from "@workspace/schemas"
import type { AdminContentListResult } from "@workspace/services"

import { AdminListView } from "./admin-list-view"
import type { CrudActionState, CrudFormAction, ReorderAction } from "./types"
import { EntityFormShell, getAdminEntityOrNotFound } from "./entity-form-page"
import { ContentModuleTable, type ModuleTableActions } from "./module-table"
import type { CrudColumn } from "./crud-table"

export interface AdminModuleConfig<
  TDomain extends { id: string; status: Status },
  TState extends CrudActionState = CrudActionState,
> {
  basePath: string
  navTitle: string
  listDescription: string
  entityLabel: string
  entityPlural: string
  emptyTitle: string
  emptyDescription: string
  newDescription: string
  getRowTitle: (row: TDomain) => string
  /** Client table component receiving only serializable `rows` + `query`. */
  Table: React.ComponentType<{ rows: TDomain[]; query: ParsedListQuery }>
  reorder?: {
    action: ReorderAction
    getSubtitle?: (row: TDomain) => string | null
  }
  listAdmin: (
    actor: Actor,
    rawParams: SearchParamsInput
  ) => Promise<AdminContentListResult<TDomain>>
  getForAdmin: (actor: Actor, id: string) => Promise<TDomain | null>
  createAction: CrudFormAction<TState>
  updateAction: CrudFormAction<TState>
  Form: React.ComponentType<{
    mode: "create" | "edit"
    item?: TDomain
    action: CrudFormAction<TState>
  }>
}

export interface ListPageProps {
  searchParams: Promise<SearchParamsInput>
}

export interface EditPageProps {
  params: Promise<{ id: string }>
}

/**
 * Builds the 3 route components (list, new, edit) for a content module so each
 * route file is a 3-line re-export instead of ~100 lines of duplicated guards,
 * metadata, 404 handling, and list/form shell wiring.
 */
export function defineAdminModulePages<
  TDomain extends { id: string; status: Status },
  TState extends CrudActionState = CrudActionState,
>(config: AdminModuleConfig<TDomain, TState>) {
  const { basePath, navTitle, entityLabel, Form, Table } = config
  const singularLower = entityLabel.toLowerCase()

  const listMetadata: Metadata = { title: navTitle }
  const newMetadata: Metadata = { title: `New ${singularLower}` }

  async function ListPage({ searchParams }: ListPageProps) {
    const actor = await requireAdminOrRedirect(basePath)
    const rawParams = await searchParams
    const data = await config.listAdmin(actor, rawParams)

    const renderTable = (rows: TDomain[], query: ParsedListQuery) => (
      <Table rows={rows} query={query} />
    )

    return (
      <AdminListView
        title={navTitle}
        description={config.listDescription}
        basePath={basePath}
        entityLabel={entityLabel}
        entityPlural={config.entityPlural}
        rawParams={rawParams}
        data={data}
        emptyTitle={config.emptyTitle}
        emptyDescription={config.emptyDescription}
        reorder={
          config.reorder
            ? {
                action: config.reorder.action,
                getTitle: config.getRowTitle,
                getSubtitle: config.reorder.getSubtitle,
              }
            : undefined
        }
        renderTable={renderTable}
      />
    )
  }

  function NewPage() {
    return (
      <EntityFormShell
        title={`New ${singularLower}`}
        description={config.newDescription}
      >
        <Form mode="create" action={config.createAction} />
      </EntityFormShell>
    )
  }

  async function editGenerateMetadata({
    params,
  }: EditPageProps): Promise<Metadata> {
    const { id } = await params
    if (!uuidSchema.safeParse(id).success) {
      return { title: `${entityLabel} not found` }
    }
    return { title: `Edit ${singularLower}` }
  }

  async function EditPage({ params }: EditPageProps) {
    const actor = await requireAdminOrRedirect(basePath)
    const { id } = await params
    const item = await getAdminEntityOrNotFound(actor, id, config.getForAdmin)

    return (
      <EntityFormShell
        title={`Edit ${singularLower}`}
        description={config.getRowTitle(item)}
      >
        <Form mode="edit" item={item} action={config.updateAction} />
      </EntityFormShell>
    )
  }

  return {
    listMetadata,
    ListPage,
    newMetadata,
    NewPage,
    editGenerateMetadata,
    EditPage,
  }
}
