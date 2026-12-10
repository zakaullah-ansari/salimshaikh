"use client"

import * as React from "react"
import type { Status } from "@workspace/schemas"

import { ArchivedNotice } from "./fields"
import { CrudForm } from "./form-shell"
import { FormSidebar } from "./form-sidebar"
import type { CrudActionState, CrudFormAction } from "./types"

export interface ModuleFormProps<
  TDomain,
  TState extends CrudActionState = CrudActionState,
> {
  mode: "create" | "edit"
  item?: TDomain
  action: CrudFormAction<TState>
}

interface EditableMeta {
  id: string
  status: Status
  updatedAt: Date
}

/**
 * Shared `<CrudForm>` + archived banner + `<FormSidebar>` wrapper so each
 * module's form only declares its explicit domain fields.
 */
export function ContentForm<TState extends CrudActionState = CrudActionState>({
  action,
  mode,
  item,
  defaultTitle = "",
  titleFieldName = "title",
  cancelHref,
  entityLabel,
  publishedAt,
  sidebarExtra,
  children,
}: {
  action: CrudFormAction<TState>
  mode: "create" | "edit"
  item?: EditableMeta
  defaultTitle?: string
  titleFieldName?: string
  cancelHref: string
  entityLabel: string
  publishedAt?: Date | string | null
  sidebarExtra?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <CrudForm<TState>
      action={action}
      defaultStatus={item?.status ?? "DRAFT"}
      defaultTitle={defaultTitle}
      titleFieldName={titleFieldName}
    >
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div className="flex min-w-0 flex-col gap-6">
        <ArchivedNotice entityLabel={entityLabel} />
        {children}
      </div>
      <FormSidebar
        cancelHref={cancelHref}
        mode={mode}
        entityLabel={entityLabel}
        updatedAt={item?.updatedAt}
        publishedAt={publishedAt}
        extra={sidebarExtra}
      />
    </CrudForm>
  )
}
