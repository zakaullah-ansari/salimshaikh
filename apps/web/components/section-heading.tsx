import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

interface SectionHeadingProps {
  id?: string
  eyebrow: string
  title: string
  /** Second line rendered in muted foreground (UIAble two-tone editorial heading). */
  mutedTitle?: string
  description?: string
  align?: "start" | "center"
  eyebrowStyle?: "hairline" | "pill"
  className?: string
}

/**
 * UIAble-inspired section header adapted to Maia tokens:
 * hairline-flanked uppercase eyebrow (or soft Maia pill), two-tone balanced
 * heading, and relaxed muted description.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  mutedTitle,
  description,
  align = "start",
  eyebrowStyle = "hairline",
  className,
}: SectionHeadingProps) {
  const isCentered = align === "center"

  return (
    <div
      className={cn(
        "flex max-w-2xl flex-col gap-4",
        isCentered && "mx-auto items-center text-center",
        !isCentered && "items-start text-start",
        className
      )}
    >
      {eyebrowStyle === "pill" ? (
        <Badge
          variant="secondary"
          className="h-auto rounded-full bg-primary-soft px-3.5 py-1.5 text-xs font-semibold text-primary-strong"
        >
          {eyebrow}
        </Badge>
      ) : (
        <div className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-[0.14em] text-primary-strong uppercase">
          <span aria-hidden="true" className="h-px w-6 bg-primary/50" />
          <span>{eyebrow}</span>
          {isCentered && (
            <span aria-hidden="true" className="h-px w-6 bg-primary/50" />
          )}
        </div>
      )}

      <h2
        id={id}
        className="font-heading text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl sm:leading-[1.15]"
      >
        {title}
        {mutedTitle && (
          <span className="block text-muted-foreground">{mutedTitle}</span>
        )}
      </h2>

      {description && (
        <p className="max-w-xl text-base leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}
