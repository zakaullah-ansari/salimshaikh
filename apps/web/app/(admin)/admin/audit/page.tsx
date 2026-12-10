import type { Metadata } from "next"
import Link from "next/link"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { uuidSchema, type SearchParamsInput } from "@workspace/schemas"
import { getAuditLogEntryForAdmin, listAuditLogs } from "@workspace/services"
import { Badge } from "@workspace/ui/components/badge"
import { buttonVariants } from "@workspace/ui/components/button"
import { ArrowLeftIcon, LockKeyholeIcon } from "lucide-react"

import { EmptyState } from "@/components/admin/crud/empty-state"
import { PageHeader } from "@/components/admin/page-header"
import { buildAuditHref } from "@/lib/admin/audit-url"
import { AuditPagination } from "./_components/audit-pagination"
import { AuditToolbar } from "./_components/audit-toolbar"
import { AuditView } from "./_components/audit-view"

export const metadata: Metadata = { title: "Audit log" }

/** Never statically cache an authenticated trail containing request IPs/UAs. */
export const dynamic = "force-dynamic"

interface AuditPageProps {
  searchParams: Promise<SearchParamsInput>
}

export default async function AuditLogPage({ searchParams }: AuditPageProps) {
  const actor = await requireAdminOrRedirect("/admin/audit")
  const rawParams = await searchParams
  const data = await listAuditLogs(actor, rawParams)

  const rawEntry = Array.isArray(rawParams.entry)
    ? rawParams.entry[0]
    : rawParams.entry
  const parsedEntry = uuidSchema.safeParse(rawEntry)
  const initialEntry = parsedEntry.success
    ? await getAuditLogEntryForAdmin(actor, parsedEntry.data)
    : null
  const initialEntryMissingId =
    parsedEntry.success && !initialEntry ? parsedEntry.data : null

  const totalPages = Math.max(
    1,
    Math.ceil(data.result.total / data.query.pageSize)
  )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Audit log"
        description="Append-only trail of sign-ins, media uploads, and content changes with redacted before/after snapshots."
        actions={
          <Badge variant="secondary" className="rounded-full">
            <LockKeyholeIcon data-icon="inline-start" aria-hidden="true" />
            Append-only · {data.counts.total}
          </Badge>
        }
      />

      <AuditToolbar
        query={data.query}
        counts={data.counts}
        options={data.options}
        filteredTotal={data.result.total}
      />

      <AuditView
        items={data.result.items}
        query={data.query}
        hasAnyEvents={data.counts.total > 0}
        initialEntry={initialEntry}
        initialEntryMissingId={initialEntryMissingId}
        outOfRange={
          data.outOfRange ? (
            <EmptyState
              title="This page is out of range"
              description={`There ${data.result.total === 1 ? "is" : "are"} ${data.result.total} matching audit event${data.result.total === 1 ? "" : "s"} across ${totalPages} page${totalPages === 1 ? "" : "s"}.`}
              action={
                <Link
                  href={buildAuditHref(data.query, { page: totalPages })}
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
          <AuditPagination query={data.query} total={data.result.total} />
        }
      />
    </div>
  )
}
