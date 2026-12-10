"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { searchMediaPickerAction } from "@workspace/actions/media"
import {
  formatMediaBytes,
  type MediaPickerItem,
  type MediaPickerKind,
} from "@workspace/schemas"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  ExternalLinkIcon,
  Loader2Icon,
  SearchIcon,
  UploadIcon,
} from "lucide-react"

import { MediaThumb } from "./media-thumb"

export function MediaPickerDialog({
  kind,
  selectedId,
  open,
  onOpenChange,
  onSelect,
}: {
  kind: MediaPickerKind
  selectedId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (item: MediaPickerItem) => void
}) {
  const [typeFilter, setTypeFilter] = useState<MediaPickerKind>(kind)
  const effectiveKind: MediaPickerKind = kind === "any" ? typeFilter : kind
  const noun =
    effectiveKind === "resume"
      ? "PDF"
      : effectiveKind === "image"
        ? "image"
        : "file"
  const searchId = `media-picker-search-${kind}`
  const [query, setQuery] = useState("")
  const [items, setItems] = useState<MediaPickerItem[]>([])
  const [total, setTotal] = useState(0)
  const [activeId, setActiveId] = useState<string | undefined>(selectedId)
  const [error, setError] = useState<string | null>(null)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [pending, startTransition] = useTransition()
  const requestSeq = useRef(0)
  const openedRef = useRef(false)

  useEffect(() => {
    if (open) {
      setActiveId(selectedId)
      setTypeFilter(kind)
    }
  }, [open, selectedId, kind])

  const runSearch = useCallback(
    (q: string) => {
      const seq = ++requestSeq.current
      startTransition(async () => {
        const result = await searchMediaPickerAction({
          kind: effectiveKind,
          q: q.trim(),
          limit: 48,
        })
        if (seq !== requestSeq.current) return
        if (result.ok) {
          setItems(result.data.items)
          setTotal(result.data.total)
          setError(null)
          setLoadedOnce(true)
          setActiveId((current) =>
            current && result.data.items.some((item) => item.id === current)
              ? current
              : result.data.items[0]?.id
          )
        } else {
          setError(result.error)
          setLoadedOnce(true)
        }
      })
    },
    [effectiveKind]
  )

  // Immediate load on open + 250 ms debounce on subsequent search changes.
  useEffect(() => {
    if (!open) {
      openedRef.current = false
      return
    }
    const delay = openedRef.current ? 250 : 0
    openedRef.current = true
    const timer = window.setTimeout(() => runSearch(query), delay)
    return () => window.clearTimeout(timer)
  }, [open, query, runSearch])

  const heading =
    kind === "resume"
      ? "Choose a PDF"
      : kind === "image"
        ? "Choose an image"
        : "Choose an image or PDF"
  const pluralNoun =
    effectiveKind === "resume"
      ? "PDFs"
      : effectiveKind === "image"
        ? "images"
        : "files"

  const activeItem = items.find((item) => item.id === activeId) ?? null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>
            Active items from the Media Library. Trashed or mismatched file
            types are excluded automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Label htmlFor={searchId} className="sr-only">
              Search media by filename or alt text
            </Label>
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${pluralNoun} by filename or alt text…`}
              maxLength={120}
              className="ps-10"
            />
          </div>
          <Link
            href={
              effectiveKind === "any"
                ? "/admin/media"
                : `/admin/media?kind=${effectiveKind}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "shrink-0 rounded-full"
            )}
          >
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            Upload in library
            <ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
            <span className="sr-only">
              (opens in a new tab; unsaved edits stay here)
            </span>
          </Link>
        </div>

        {kind === "any" ? (
          <div
            role="group"
            aria-label="Filter by file type"
            className="mt-3 flex w-fit items-center gap-1 rounded-full bg-muted/70 p-1"
          >
            {(
              [
                ["any", "All"],
                ["image", "Images"],
                ["resume", "PDFs"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={typeFilter === value}
                onClick={() => setTypeFilter(value)}
                className={cn(
                  "h-7 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  typeFilter === value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-4 min-h-56" aria-busy={pending}>
          {error ? (
            <Alert variant="destructive" role="alert">
              <CircleAlertIcon aria-hidden="true" />
              <AlertTitle>Could not load media</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>{error}</span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => runSearch(query)}
                  className="cursor-pointer rounded-full"
                >
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          ) : !loadedOnce && pending ? (
            <div
              className="grid grid-cols-2 gap-3 sm:grid-cols-3"
              aria-label="Loading media"
            >
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="h-40 animate-pulse rounded-2xl bg-muted/60"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed bg-muted/20 px-6 py-10 text-center">
              <p className="text-sm font-medium">
                {query.trim()
                  ? `No matching ${pluralNoun}`
                  : `No active ${pluralNoun} yet`}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {query.trim()
                  ? "Try a different filename or alt-text search."
                  : `Upload ${effectiveKind === "resume" ? "a PDF" : effectiveKind === "image" ? "an image" : "a file"} in the Media Library (opens in a new tab so this form keeps your edits), then come back and search.`}
              </p>
              {query.trim() ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setQuery("")}
                  className="mt-1 cursor-pointer rounded-full"
                >
                  Clear search
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <p
                className="mb-2 text-xs text-muted-foreground"
                aria-live="polite"
              >
                {total}{" "}
                {effectiveKind === "resume"
                  ? "PDF"
                  : effectiveKind === "image"
                    ? "image"
                    : "file"}
                {total === 1 ? "" : "s"}
                {total > items.length
                  ? ` · showing newest ${items.length}`
                  : ""}
                {pending ? " · updating…" : ""}
              </p>
              <div
                role="radiogroup"
                aria-label={`Available ${pluralNoun}`}
                className="grid max-h-[46vh] grid-cols-2 gap-3 overflow-y-auto pe-1 sm:grid-cols-3"
              >
                {items.map((item) => {
                  const checked = item.id === activeId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => setActiveId(item.id)}
                      onDoubleClick={() => onSelect(item)}
                      className={cn(
                        "group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border bg-card text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        checked
                          ? "border-primary ring-2 ring-primary/30"
                          : "hover:border-foreground/30"
                      )}
                    >
                      <div className="relative">
                        <MediaThumb
                          url={item.url}
                          mime={item.mime}
                          alt={item.alt}
                          className="aspect-[4/3] w-full"
                        />
                        {checked ? (
                          <span className="absolute end-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                            <CheckCircle2Icon
                              className="size-4"
                              aria-hidden="true"
                            />
                          </span>
                        ) : null}
                      </div>
                      <div className="flex min-w-0 flex-col gap-1 p-2.5">
                        <span
                          className="truncate text-xs font-medium"
                          title={item.filename}
                        >
                          {item.filename}
                        </span>
                        <span className="line-clamp-2 min-h-4 text-[11px] text-muted-foreground">
                          {item.alt}
                        </span>
                        <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span>{formatMediaBytes(item.size)}</span>
                          {item.width && item.height ? (
                            <span>
                              · {item.width}×{item.height}
                            </span>
                          ) : null}
                          {item.inUse ? (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              In use
                            </Badge>
                          ) : null}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer rounded-full"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!activeItem}
            onClick={() => {
              if (activeItem) onSelect(activeItem)
            }}
            className="cursor-pointer rounded-full"
          >
            {pending && !activeItem ? (
              <Loader2Icon
                data-icon="inline-start"
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : null}
            Use selected {noun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
