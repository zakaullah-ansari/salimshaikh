import { AUDIT_ACTION_LABELS, type AuditAction } from "@workspace/schemas"
import { cn } from "@workspace/ui/lib/utils"

type Tone = "positive" | "neutral" | "caution" | "destructive"

const ACTION_TONES: Record<AuditAction, Tone> = {
  CREATE: "positive",
  PUBLISH: "positive",
  UPLOAD: "positive",
  RESTORE: "positive",
  UPDATE: "neutral",
  REORDER: "neutral",
  LOGIN: "neutral",
  LOGOUT: "neutral",
  ARCHIVE: "caution",
  DELETE: "destructive",
  LOGIN_FAILED: "destructive",
}

const TONE_STYLES: Record<Tone, { pill: string; dot: string }> = {
  positive: {
    pill: "border-primary/20 bg-primary-soft text-primary-strong",
    dot: "bg-primary-strong",
  },
  neutral: {
    pill: "border-border bg-muted/70 text-foreground",
    dot: "bg-muted-foreground",
  },
  caution: {
    pill: "border-amber-600/25 bg-amber-500/10 text-amber-900 dark:border-amber-400/25 dark:text-amber-300",
    dot: "bg-amber-600 dark:bg-amber-400",
  },
  destructive: {
    pill: "border-destructive/25 bg-destructive/10 text-destructive-strong",
    dot: "bg-destructive-strong",
  },
}

export function AuditActionBadge({
  action,
  className,
}: {
  action: AuditAction
  className?: string
}) {
  const tone = TONE_STYLES[ACTION_TONES[action]]
  return (
    <span
      data-slot="audit-action-badge"
      data-action={action}
      title={action}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap",
        tone.pill,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", tone.dot)}
      />
      {AUDIT_ACTION_LABELS[action]}
    </span>
  )
}
