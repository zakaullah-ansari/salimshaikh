import { AUDIT_FILTER_TIME_ZONE } from "@workspace/schemas"
import { cn } from "@workspace/ui/lib/utils"

const IST_DAY = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: AUDIT_FILTER_TIME_ZONE,
})

const IST_CLOCK = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: AUDIT_FILTER_TIME_ZONE,
})

function toValidDate(value: Date | string): Date | null {
  const date = typeof value === "string" ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

/** Deterministic server/client-safe IST string, e.g. `07 Dec 2026, 17:30:05 IST`. */
export function formatAuditTimestamp(value: Date | string): string {
  const date = toValidDate(value)
  if (!date) return "—"
  return `${IST_DAY.format(date)}, ${IST_CLOCK.format(date)} IST`
}

export function AuditTime({
  value,
  className,
}: {
  value: Date | string
  className?: string
}) {
  const date = toValidDate(value)
  if (!date) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  const iso = date.toISOString()
  return (
    <time
      dateTime={iso}
      title={`${iso} (UTC)`}
      className={cn(
        "flex flex-col gap-0.5 text-xs whitespace-nowrap tabular-nums",
        className
      )}
    >
      <span className="font-medium text-foreground">
        {IST_DAY.format(date)}
      </span>
      <span className="text-muted-foreground">
        {IST_CLOCK.format(date)} IST
      </span>
    </time>
  )
}
