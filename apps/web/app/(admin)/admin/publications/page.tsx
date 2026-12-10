import type { Metadata } from "next"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { listAdminPublications } from "@workspace/services"
import type { SearchParamsInput } from "@workspace/schemas"

import { AdminListView } from "@/components/admin/crud/admin-list-view"
import { PublicationsTable } from "./_components/publications-table"

export const metadata: Metadata = {
  title: "Publications",
}

interface PublicationsPageProps {
  searchParams: Promise<SearchParamsInput>
}

export default async function PublicationsPage({
  searchParams,
}: PublicationsPageProps) {
  const actor = await requireAdminOrRedirect("/admin/publications")
  const rawParams = await searchParams
  const data = await listAdminPublications(actor, rawParams)

  return (
    <AdminListView
      title="Publications"
      description="Manage journal articles, conference papers, and book chapters shown on the public portfolio."
      basePath="/admin/publications"
      entityLabel="Publication"
      entityPlural="publications"
      rawParams={rawParams}
      data={data}
      emptyTitle="No publications yet"
      emptyDescription="Add your first journal article, conference paper, or book chapter. Drafts stay private until you publish them."
      renderTable={(rows, query) => (
        <PublicationsTable rows={rows} query={query} />
      )}
    />
  )
}
