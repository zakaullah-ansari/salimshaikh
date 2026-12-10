"use client"

import {
  bulkFaqAction,
  hardDeleteFaqAction,
  transitionFaqAction,
} from "@workspace/actions/faqs"
import type { Faq, ParsedListQuery } from "@workspace/schemas"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/faqs"

const COLUMNS: CrudColumn<Faq>[] = [
  primaryColumn<Faq>({
    label: "Question",
    sortKey: "question",
    getTitle: (row) => row.question,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => row.answer,
    minWidth: "min-w-[20rem]",
  }),
  orderColumn<Faq>(),
  updatedAtColumn<Faq>(),
]

export function FaqsTable({
  rows,
  query,
}: {
  rows: Faq[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="FAQ"
      entityPlural="FAQs"
      getRowTitle={(row) => row.question}
      columns={COLUMNS}
      actions={{
        transition: transitionFaqAction,
        bulk: bulkFaqAction,
        hardDelete: hardDeleteFaqAction,
      }}
      getPublicHref={(row) => (row.status === "PUBLISHED" ? "/#faq" : null)}
    />
  )
}
