"use client"

import {
  bulkCertificationAction,
  hardDeleteCertificationAction,
  transitionCertificationAction,
} from "@workspace/actions/certifications"
import type { Certification, ParsedListQuery } from "@workspace/schemas"

import type { CrudColumn } from "@/components/admin/crud/crud-table"
import { ContentModuleTable } from "@/components/admin/crud/module-table"
import {
  dateColumn,
  orderColumn,
  primaryColumn,
  updatedAtColumn,
} from "@/components/admin/crud/table-cells"

const BASE = "/admin/certifications"

const COLUMNS: CrudColumn<Certification>[] = [
  primaryColumn<Certification>({
    label: "Certification",
    sortKey: "title",
    getTitle: (row) => row.title,
    getHref: (row) => `${BASE}/${row.id}/edit`,
    getSubtitle: (row) => row.issuer,
  }),
  dateColumn<Certification>({
    key: "issuedOn",
    label: "Issued",
    getValue: (row) => row.issuedOn,
  }),
  dateColumn<Certification>({
    key: "expiresOn",
    label: "Expires",
    getValue: (row) => row.expiresOn,
    emptyLabel: "No expiry",
  }),
  orderColumn<Certification>(),
  updatedAtColumn<Certification>(),
]

export function CertificationsTable({
  rows,
  query,
}: {
  rows: Certification[]
  query: ParsedListQuery
}) {
  return (
    <ContentModuleTable
      rows={rows}
      query={query}
      basePath={BASE}
      entityLabel="Certification"
      entityPlural="certifications"
      getRowTitle={(row) => row.title}
      columns={COLUMNS}
      actions={{
        transition: transitionCertificationAction,
        bulk: bulkCertificationAction,
        hardDelete: hardDeleteCertificationAction,
      }}
    />
  )
}
