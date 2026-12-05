import type { Metadata } from "next"
import Link from "next/link"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { listAdminPublications } from "@workspace/services"
import type { SearchParamsInput } from "@workspace/schemas"
import { buttonVariants } from "@workspace/ui/components/button"
import { PlusIcon } from "lucide-react"

import { PageHeader } from "@/components/admin/page-header"
import { EmptyState } from "@/components/admin/crud/empty-state"
import { ListPagination } from "@/components/admin/crud/pagination"
import { ListToolbar } from "@/components/admin/crud/list-toolbar"
import { OutOfRangePage } from "@/components/admin/crud/out-of-range"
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
  const { query, result, counts, outOfRange } = await listAdminPublications(
    actor,
    rawParams
  )

  const newButton = (
    <Link href="/admin/publications/new" className={buttonVariants()}>
      <PlusIcon data-icon="inline-start" aria-hidden="true" />
      New publication
    </Link>
  )

  const hasAnyPublications = counts.ALL > 0
  const isFiltering = query.search.length > 0 || query.statusFilter !== "ALL"

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Publications"
        description="Manage journal articles, conference papers, and book chapters shown on the public portfolio."
        actions={newButton}
      />

      <ListToolbar
        basePath="/admin/publications"
        query={query}
        rawParams={rawParams}
        counts={counts}
        entityPlural="Publications"
      />

      {outOfRange ? (
        <OutOfRangePage
          basePath="/admin/publications"
          query={query}
          total={result.total}
          entityPlural="publications"
        />
      ) : !hasAnyPublications ? (
        <EmptyState
          title="No publications yet"
          description="Add your first journal article, conference paper, or book chapter. Drafts stay private until you publish them."
          action={newButton}
        />
      ) : result.items.length === 0 && isFiltering ? (
        <EmptyState
          title="No matching publications"
          description="No publications match the current search or status filter. Try clearing your filters."
          action={
            <Link
              href="/admin/publications"
              className={buttonVariants({ variant: "outline" })}
            >
              Clear filters
            </Link>
          }
        />
      ) : (
        <PublicationsTable rows={result.items} query={query} />
      )}

      {!outOfRange && result.total > 0 ? (
        <ListPagination
          basePath="/admin/publications"
          query={query}
          total={result.total}
          entityPlural="publications"
        />
      ) : null}
    </div>
  )
}
