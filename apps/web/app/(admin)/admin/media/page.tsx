import type { Metadata } from "next"
import Link from "next/link"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import {
  parseR2Env,
  unconfiguredR2EnvKeys,
  type SearchParamsInput,
} from "@workspace/schemas"
import { listAdminMedia } from "@workspace/services"
import { buttonVariants } from "@workspace/ui/components/button"
import { ArrowLeftIcon } from "lucide-react"

import { EmptyState } from "@/components/admin/crud/empty-state"
import { buildMediaHref } from "@/lib/admin/media-url"
import { MediaLibraryClient } from "./_components/media-library-client"
import { MediaPagination } from "./_components/media-pagination"
import { MediaToolbar } from "./_components/media-toolbar"

export const metadata: Metadata = { title: "Media library" }

interface MediaPageProps {
  searchParams: Promise<SearchParamsInput>
}

export default async function MediaLibraryPage({
  searchParams,
}: MediaPageProps) {
  const actor = await requireAdminOrRedirect("/admin/media")
  const rawParams = await searchParams
  const data = await listAdminMedia(actor, rawParams)
  const missingR2 = unconfiguredR2EnvKeys(process.env)
  const storageReady =
    missingR2.length === 0 && parseR2Env(process.env) !== null

  const totalPages = Math.max(
    1,
    Math.ceil(data.result.total / data.query.pageSize)
  )

  return (
    <MediaLibraryClient
      items={data.result.items}
      query={data.query}
      hasAnyActive={data.counts.active > 0}
      hasAnyTrash={data.counts.trash > 0}
      storageReady={storageReady}
      missingKeys={missingR2}
      toolbar={
        <MediaToolbar
          query={data.query}
          counts={data.counts}
          filteredTotal={data.result.total}
        />
      }
      outOfRange={
        data.outOfRange ? (
          <EmptyState
            title="This page is out of range"
            description={`There ${data.result.total === 1 ? "is" : "are"} now ${data.result.total} media file${data.result.total === 1 ? "" : "s"} in this view across ${totalPages} ${totalPages === 1 ? "page" : "pages"}.`}
            action={
              <Link
                href={buildMediaHref(data.query, { page: totalPages })}
                className={buttonVariants({ variant: "outline" })}
              >
                <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                Go to page {totalPages}
              </Link>
            }
          />
        ) : null
      }
      pagination={
        <MediaPagination query={data.query} total={data.result.total} />
      }
    />
  )
}
