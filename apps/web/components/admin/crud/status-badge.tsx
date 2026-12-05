import type { Status } from "@workspace/schemas"
import { cn } from "@workspace/ui/lib/utils"

const STATUS_STYLES: Record<
  Status,
  { label: string; className: string; dot: string }
> = {
  PUBLISHED: {
    label: "Published",
    className: "border-primary/20 bg-primary-soft text-primary-strong",
    dot: "bg-primary-strong",
  },
  DRAFT: {
    label: "Draft",
    className: "border-border bg-muted/70 text-foreground",
    dot: "bg-muted-foreground",
  },
  ARCHIVED: {
    label: "Archived",
    className:
      "border-amber-600/25 bg-amber-500/10 text-amber-900 dark:border-amber-400/25 dark:text-amber-300",
    dot: "bg-amber-600 dark:bg-amber-400",
  },
}

export function StatusBadge({
  status,
  className,
}: {
  status: Status
  className?: string
}) {
  const config = STATUS_STYLES[status]
  return (
    <span
      data-slot="status-badge"
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap",
        config.className,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", config.dot)}
      />
      {config.label}
    </span>
  )
}
