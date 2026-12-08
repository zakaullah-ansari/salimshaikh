import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@workspace/ui/components/card"
import { ArrowUpRightIcon, BookOpenIcon, UsersIcon } from "lucide-react"

import type { Publication } from "@/data/profile"

interface PublicationCardProps {
  publication: Publication
  index?: number
}

/**
 * Maia-styled publication card:
 * - rounded-2xl container with ring-1 + shadow-sm -> hover:shadow-md lift
 * - generous p-6 / sm:p-7 spacing via --card-spacing
 * - rounded-full badges for year, article type, and research topics
 * - logical properties (-ms-, ps-, pe-) for RTL resilience
 */
export function PublicationCard({ publication, index }: PublicationCardProps) {
  const {
    title,
    venue,
    publisher,
    year,
    isReview,
    topics,
    authors,
    scholarUrl,
    recordLabel = "View on Google Scholar",
  } = publication

  return (
    <Card className="h-full rounded-2xl shadow-sm transition-shadow duration-200 [--card-spacing:--spacing(6)] hover:shadow-md sm:[--card-spacing:--spacing(7)]">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="default"
              className="h-auto rounded-full px-2.5 py-1 font-semibold"
            >
              {year}
            </Badge>
            <Badge
              variant="outline"
              className="h-auto rounded-full px-2.5 py-1 font-medium"
            >
              {isReview ? "Review Article" : "Research Article"}
            </Badge>
          </div>
          {typeof index === "number" && (
            <span
              aria-hidden="true"
              className="font-heading text-xs font-semibold tracking-wider text-muted-foreground tabular-nums"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <h3 className="font-heading text-lg leading-snug font-semibold text-balance text-foreground">
          {title}
        </h3>

        <div className="space-y-2 text-sm text-muted-foreground">
          <p className="flex items-start gap-2">
            <BookOpenIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary-strong"
            />
            <span className="leading-relaxed">
              <span className="font-medium text-foreground/90">{venue}</span>
              {publisher ? ` (${publisher})` : null}
              {` · ${year}`}
            </span>
          </p>

          {authors && authors.length > 0 && (
            <p className="flex items-start gap-2">
              <UsersIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary-strong"
              />
              <span>{authors.join(", ")}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {topics.map((topic) => (
            <Badge
              key={topic}
              variant="secondary"
              className="h-auto rounded-full bg-primary-soft/70 px-2.5 py-1 text-xs font-medium text-primary-strong"
            >
              {topic}
            </Badge>
          ))}
        </div>
      </CardContent>

      <CardFooter className="pt-2">
        <Button
          variant="ghost"
          size="sm"
          render={
            <a
              href={scholarUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${recordLabel}: "${title}"`}
            />
          }
          className="-ms-2 rounded-full px-3 text-primary-strong hover:bg-primary-soft hover:text-primary-strong"
          nativeButton={false}
        >
          {recordLabel}
          <ArrowUpRightIcon data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  )
}
