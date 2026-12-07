import Link from "next/link"
import { AUDIT_PAGE_SIZES, type AuditListQuery } from "@workspace/schemas"
import { paginationItems, paginationRange } from "@workspace/services"
import { buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { buildAuditHref } from "@/lib/admin/audit-url"

export function AuditPagination({
  query,
  total,
}: {
  query: AuditListQuery
  total: number
}) {
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  const page = Math.min(query.page, totalPages)
  const { start, end } = paginationRange(page, query.pageSize, total)
  const items = paginationItems(page, totalPages)

  return (
    <nav
      aria-label="Audit log pagination"
      className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === 0 ? (
            "No audit events"
          ) : (
            <>
              Showing{" "}
              <span className="font-medium text-foreground">{start}</span>–
              <span className="font-medium text-foreground">{end}</span> of{" "}
              <span className="font-medium text-foreground">{total}</span>{" "}
              events
            </>
          )}
        </p>
        <div
          className="flex items-center gap-1 text-xs text-muted-foreground"
          aria-label="Events per page"
        >
          <span className="me-1">Per page:</span>
          {AUDIT_PAGE_SIZES.map((size) => {
            const active = size === query.pageSize
            return (
              <Link
                key={size}
                href={buildAuditHref(query, {
                  pageSize: size,
                  resetPage: true,
                })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex h-7 min-w-8 items-center justify-center rounded-full px-2 font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-primary-soft text-primary-strong"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {size}
              </Link>
            )
          })}
        </div>
      </div>

      {totalPages > 1 ? (
        <ul className="flex flex-wrap items-center gap-1">
          <li>
            {page <= 1 ? (
              <span
                aria-disabled="true"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "pointer-events-none rounded-full opacity-50"
                )}
              >
                <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                Previous
              </span>
            ) : (
              <Link
                href={buildAuditHref(query, { page: page - 1 })}
                rel="prev"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-full"
                )}
              >
                <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                Previous
              </Link>
            )}
          </li>
          {items.map((item) => (
            <li key={item}>
              {typeof item === "number" ? (
                <Link
                  href={buildAuditHref(query, { page: item })}
                  aria-current={item === page ? "page" : undefined}
                  aria-label={`Page ${item}`}
                  className={cn(
                    buttonVariants({
                      variant: item === page ? "default" : "ghost",
                      size: "icon-sm",
                    }),
                    "rounded-full tabular-nums"
                  )}
                >
                  {item}
                </Link>
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground"
                >
                  …
                </span>
              )}
            </li>
          ))}
          <li>
            {page >= totalPages ? (
              <span
                aria-disabled="true"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "pointer-events-none rounded-full opacity-50"
                )}
              >
                Next
                <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
              </span>
            ) : (
              <Link
                href={buildAuditHref(query, { page: page + 1 })}
                rel="next"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-full"
                )}
              >
                Next
                <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
              </Link>
            )}
          </li>
        </ul>
      ) : null}
    </nav>
  )
}
