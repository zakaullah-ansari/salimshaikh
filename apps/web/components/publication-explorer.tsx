"use client"

import * as React from "react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { PublicationCard } from "@/components/publication-card"
import {
  publicationFilters,
  type Publication,
  type PublicationTopic,
} from "@/data/profile"

type FilterValue = PublicationTopic | "all"

interface PublicationExplorerProps {
  publications: readonly Publication[]
}

export function PublicationExplorer({
  publications,
}: PublicationExplorerProps) {
  const [activeFilter, setActiveFilter] = React.useState<FilterValue>("all")

  const filtered = React.useMemo(
    () =>
      activeFilter === "all"
        ? publications
        : publications.filter((pub) => pub.topics.includes(activeFilter)),
    [activeFilter, publications]
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter publications by research topic"
          className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-3xl bg-card p-1.5 shadow-xs ring-1 ring-foreground/10 sm:rounded-full"
        >
          {publicationFilters.map((filter) => {
            const isActive = activeFilter === filter.value
            return (
              <Button
                key={filter.value}
                type="button"
                size="sm"
                variant={isActive ? "default" : "ghost"}
                aria-pressed={isActive}
                onClick={() => setActiveFilter(filter.value)}
                className={cn(
                  "rounded-full px-4",
                  !isActive && "text-muted-foreground hover:text-foreground"
                )}
              >
                {filter.label}
              </Button>
            )
          })}
        </div>

        <p
          aria-live="polite"
          className="text-sm font-medium text-muted-foreground"
        >
          Showing{" "}
          <span className="text-foreground">
            {filtered.length} of {publications.length}
          </span>{" "}
          selected publications
        </p>
      </div>

      <div className="grid items-stretch gap-6 md:grid-cols-2">
        {filtered.map((publication, index) => (
          <PublicationCard
            key={publication.id}
            publication={publication}
            index={index}
          />
        ))}
      </div>
    </div>
  )
}
