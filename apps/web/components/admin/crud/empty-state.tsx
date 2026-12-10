import type { LucideIcon } from "lucide-react"
import { InboxIcon } from "lucide-react"

export function EmptyState({
  title,
  description,
  icon: Icon = InboxIcon,
  action,
}: {
  title: string
  description: string
  icon?: LucideIcon
  action?: React.ReactNode
}) {
  return (
    <div
      data-slot="empty-state"
      className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed bg-card/40 px-6 py-14 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-strong"
      >
        <Icon className="size-5" />
      </span>
      <h2 className="font-heading text-base font-semibold tracking-tight">
        {title}
      </h2>
      <p className="max-w-md text-sm text-pretty text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
