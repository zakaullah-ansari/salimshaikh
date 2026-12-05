import Link from "next/link"
import type { ParsedListQuery } from "@workspace/schemas"
import { buttonVariants } from "@workspace/ui/components/button"
import { ArrowLeftIcon } from "lucide-react"

import { buildListHref } from "@/lib/admin/list-url"
import { EmptyState } from "./empty-state"

/** Shown when `page > totalPages` (e.g. after deleting the last row on a page). */
export function OutOfRangePage({
  basePath,
  query,
  total,
  entityPlural,
}: {
  basePath: string
  query: ParsedListQuery
  total: number
  entityPlural: string
}) {
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  return (
    <EmptyState
      title="This page is out of range"
      description={`There ${total === 1 ? "is" : "are"} now ${total} ${entityPlural.toLowerCase()} across ${totalPages} ${totalPages === 1 ? "page" : "pages"}. Return to the latest results.`}
      action={
        <Link
          href={buildListHref(basePath, query, {
            page: totalPages,
          })}
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Go to page {totalPages}
        </Link>
      }
    />
  )
}
