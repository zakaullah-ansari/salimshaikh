import Link from "next/link"
import type { MediaListQuery } from "@workspace/schemas"
import type { MediaCounts } from "@workspace/services"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import { Link2Icon, SearchIcon, XIcon } from "lucide-react"

import { buildMediaHref, mediaHiddenFilterInputs } from "@/lib/admin/media-url"

const VIEW_TABS = [
  { value: "active", label: "Library" },
  { value: "trash", label: "Trash" },
] as const

const KIND_TABS = [
  { value: "all", label: "All types" },
  { value: "image", label: "Images" },
  { value: "resume", label: "PDFs" },
] as const

function countForKind(
  kind: MediaListQuery["kind"],
  view: MediaListQuery["view"],
  counts: MediaCounts,
  filteredTotal: number
): number {
  if (view === "trash") return kind === "all" ? counts.trash : filteredTotal
  if (kind === "image") return counts.images
  if (kind === "resume") return counts.resumes
  return counts.active
}

export function MediaToolbar({
  query,
  counts,
  filteredTotal,
}: {
  query: MediaListQuery
  counts: MediaCounts
  filteredTotal: number
}) {
  const hidden = mediaHiddenFilterInputs(query)
  const hasFilters =
    query.q.length > 0 || query.kind !== "all" || query.view !== "active"

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Media library or trash"
          className="-mx-1 max-w-full overflow-x-auto px-1 pb-0.5"
        >
          <ul className="flex w-fit items-center gap-1 rounded-full bg-muted/70 p-1">
            {VIEW_TABS.map((tab) => {
              const active = query.view === tab.value
              const count =
                tab.value === "active" ? counts.active : counts.trash
              return (
                <li key={tab.value}>
                  <Link
                    href={
                      tab.value === "trash"
                        ? "/admin/media?view=trash"
                        : "/admin/media"
                    }
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      active
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                        active
                          ? "bg-primary-soft text-primary-strong"
                          : "bg-background/80 text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link2Icon className="size-3.5" aria-hidden="true" />
          <span>
            <strong className="font-medium text-foreground">
              {counts.inUse}
            </strong>{" "}
            active file{counts.inUse === 1 ? "" : "s"} referenced by content
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav
          aria-label="Filter by media type"
          className="-mx-1 max-w-full overflow-x-auto px-1 pb-0.5"
        >
          <ul className="flex w-fit items-center gap-1">
            {KIND_TABS.map((tab) => {
              const active = query.kind === tab.value
              return (
                <li key={tab.value}>
                  <Link
                    href={buildMediaHref(query, {
                      kind: tab.value,
                      resetPage: true,
                    })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      buttonVariants({
                        variant: active ? "secondary" : "ghost",
                        size: "sm",
                      }),
                      "rounded-full"
                    )}
                  >
                    {tab.label}
                    <span className="text-[11px] tabular-nums opacity-75">
                      {countForKind(
                        tab.value,
                        query.view,
                        counts,
                        filteredTotal
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <form
          action="/admin/media"
          method="get"
          role="search"
          className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
        >
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <div className="relative min-w-0 sm:w-64">
            <Label htmlFor="media-search" className="sr-only">
              Search media by filename or alt text
            </Label>
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="media-search"
              name="q"
              type="search"
              defaultValue={query.q}
              maxLength={120}
              placeholder="Search filename or alt…"
              className="ps-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="cursor-pointer rounded-full"
            >
              Search
            </Button>
            {hasFilters ? (
              <Link
                href="/admin/media"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "rounded-full"
                )}
              >
                <XIcon data-icon="inline-start" aria-hidden="true" />
                Reset
              </Link>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  )
}
