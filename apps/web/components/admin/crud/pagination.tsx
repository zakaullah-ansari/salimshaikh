import Link from "next/link"
import type { ParsedListQuery } from "@workspace/schemas"
import { paginationItems, paginationRange } from "@workspace/services"
import { buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { buildListHref } from "@/lib/admin/list-url"

export function ListPagination({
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
  const page = Math.min(query.page, totalPages)
  const { start, end } = paginationRange(page, query.pageSize, total)
  const items = paginationItems(page, totalPages)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {total === 0 ? (
          <>No {entityPlural.toLowerCase()}</>
        ) : (
          <>
            Showing <span className="font-medium text-foreground">{start}</span>
            –<span className="font-medium text-foreground">{end}</span> of{" "}
            <span className="font-medium text-foreground">{total}</span>{" "}
            {entityPlural.toLowerCase()}
          </>
        )}
      </p>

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
                href={buildListHref(basePath, query, { page: page - 1 })}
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
                  href={buildListHref(basePath, query, { page: item })}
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
                href={buildListHref(basePath, query, { page: page + 1 })}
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
