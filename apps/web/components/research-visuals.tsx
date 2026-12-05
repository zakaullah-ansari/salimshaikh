import {
  ActivityIcon,
  ArrowRightIcon,
  BabyIcon,
  BrainIcon,
  ClipboardListIcon,
  CloudRainIcon,
  GitMergeIcon,
  HeartPulseIcon,
  RadioTowerIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from "lucide-react"

import type { ResearchVisual } from "@/data/profile"
import { cn } from "@workspace/ui/lib/utils"

/**
 * Schematic mini-visuals for the UIAble-inspired research bento.
 * All visuals are conceptual diagrams (no fabricated metrics, scores, or axes).
 */
export function ResearchVisualDiagram({
  visual,
  className,
}: {
  visual: ResearchVisual
  className?: string
}) {
  switch (visual) {
    case "pipeline":
      return <PipelineVisual className={className} />
    case "flow":
      return <FlowVisual className={className} />
    case "ensemble":
      return <EnsembleVisual className={className} />
    case "network":
      return <NetworkVisual className={className} />
    case "forecast":
      return <ForecastVisual className={className} />
    case "wearable":
      return <WearableVisual className={className} />
  }
}

const pipelineNodes = [
  { icon: ClipboardListIcon, label: "Symptoms & Data" },
  { icon: BrainIcon, label: "Ensemble ML" },
  { icon: ShieldCheckIcon, label: "Dengue Prediction" },
  { icon: StethoscopeIcon, label: "Recommendation" },
] as const

function PipelineVisual({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/10 bg-card/80 p-4 sm:p-5",
        className
      )}
      aria-label="Conceptual pipeline: symptoms and data to ensemble ML, dengue prediction, and recommendation"
      role="img"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dotted-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_85%)] opacity-50"
      />
      <ol className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-4 sm:gap-2">
        {pipelineNodes.map(({ icon: Icon, label }, index) => (
          <li
            key={label}
            className="relative flex items-center gap-3 rounded-xl border border-foreground/8 bg-card p-3 shadow-xs sm:flex-col sm:items-start sm:gap-2.5"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-strong">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              {index < pipelineNodes.length - 1 && (
                <ArrowRightIcon
                  aria-hidden="true"
                  className="hidden size-3.5 text-muted-foreground/70 sm:block rtl:rotate-180"
                />
              )}
            </div>
            <span className="text-xs leading-snug font-semibold text-foreground">
              {label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function FlowVisual({ className }: { className?: string }) {
  const stages = ["Healthcare Data", "ML Recommender", "Decision Support"]
  return (
    <div
      className={cn("space-y-2 rounded-2xl bg-muted/70 p-4", className)}
      aria-hidden="true"
    >
      {stages.map((stage, index) => (
        <div key={stage} className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
              index === 1
                ? "bg-primary text-primary-foreground"
                : "bg-card text-primary-strong shadow-xs"
            )}
          >
            {index + 1}
          </span>
          <div className="flex h-8 flex-1 items-center rounded-lg border border-foreground/6 bg-card px-3 shadow-xs">
            <span className="text-xs font-medium text-foreground">{stage}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

function EnsembleVisual({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl bg-muted/70 p-4",
        className
      )}
      aria-hidden="true"
    >
      <div className="flex flex-col gap-1.5">
        {["Base", "Base", "Base"].map((label, index) => (
          <span
            key={index}
            className="rounded-md border border-foreground/8 bg-card px-2 py-1 text-[10px] font-medium text-muted-foreground"
          >
            {label} {index === 2 ? "N" : index + 1}
          </span>
        ))}
      </div>
      <GitMergeIcon className="size-5 shrink-0 -rotate-90 text-primary-strong" />
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-primary-soft px-3 py-2 text-xs font-semibold text-primary-strong">
        <BrainIcon className="size-4" />
        Optimized Ensemble
      </span>
    </div>
  )
}

function NetworkVisual({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-[7.5rem] items-center justify-center overflow-hidden rounded-2xl bg-muted/70 p-4",
        className
      )}
      aria-hidden="true"
    >
      <span className="absolute size-24 rounded-full border border-dashed border-primary/30" />
      <span className="absolute size-16 rounded-full border border-primary/25" />
      <span className="relative flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
        <RadioTowerIcon className="size-5" />
      </span>
      <span className="absolute end-8 top-4 size-2.5 rounded-full bg-primary-strong ring-4 ring-primary-soft" />
      <span className="absolute start-8 bottom-4 size-2.5 rounded-full bg-primary-strong ring-4 ring-primary-soft" />
      <span className="absolute end-6 bottom-5 rounded-full bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground shadow-xs">
        Sensor Nodes
      </span>
    </div>
  )
}

function ForecastVisual({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-[7.5rem] flex-col justify-between overflow-hidden rounded-2xl bg-muted/70 p-4",
        className
      )}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CloudRainIcon className="size-3.5 text-primary-strong" />
          Environmental Series
        </span>
        <span>Schematic</span>
      </div>
      <svg
        viewBox="0 0 240 56"
        fill="none"
        className="h-12 w-full text-primary"
        preserveAspectRatio="none"
      >
        <path
          d="M0 44 C24 40 32 18 56 24 C80 30 92 8 120 14 C148 20 160 36 184 20 C204 8 220 12 240 6 V56 H0 Z"
          className="fill-primary/12"
        />
        <path
          d="M0 44 C24 40 32 18 56 24 C80 30 92 8 120 14 C148 20 160 36 184 20 C204 8 220 12 240 6"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

function WearableVisual({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-stretch gap-4 rounded-2xl bg-muted/70 p-4 sm:flex-row sm:items-center",
        className
      )}
      aria-hidden="true"
    >
      <div className="flex items-center gap-3 rounded-xl border border-foreground/8 bg-card p-3 shadow-xs sm:w-48 sm:shrink-0">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
          <BabyIcon className="size-5" />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold text-foreground">
            Wearable Sensing
          </p>
          <p className="text-[11px] text-muted-foreground">
            Infant health monitoring
          </p>
        </div>
      </div>
      <div className="relative flex h-14 flex-1 items-center overflow-hidden rounded-xl bg-card px-3">
        <ActivityIcon className="me-2 size-4 shrink-0 text-primary-strong" />
        <svg
          viewBox="0 0 220 40"
          fill="none"
          className="h-9 w-full text-primary"
          preserveAspectRatio="none"
        >
          <path
            d="M0 22 H36 L44 12 L52 32 L62 6 L72 34 L80 22 H118 L126 14 L134 30 L144 8 L154 32 L162 22 H220"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <HeartPulseIcon className="ms-2 size-4 shrink-0 text-primary-strong" />
      </div>
    </div>
  )
}
