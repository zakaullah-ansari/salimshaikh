"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  getMediaSummaryAction,
  type MediaSummary,
} from "@workspace/actions/media"
import {
  formatMediaBytes,
  type MediaPickerItem,
  type MediaPickerKind,
} from "@workspace/schemas"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import {
  CircleAlertIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImagePlusIcon,
  Loader2Icon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"

import { MediaPickerDialog } from "@/components/admin/media/media-picker-dialog"
import { MediaThumb } from "@/components/admin/media/media-thumb"
import { describedByIds } from "./form-primitives"
import { useCrudForm } from "./form-shell"

export type MediaReferenceFieldName =
  | "avatarMediaId"
  | "resumeMediaId"
  | "ogImageMediaId"
  | "coverMediaId"
  | "mediaId"

export function kindForMediaField(
  name: MediaReferenceFieldName
): MediaPickerKind {
  if (name === "resumeMediaId") return "resume"
  if (name === "mediaId") return "any"
  return "image"
}

function summaryFromPicker(item: MediaPickerItem): MediaSummary {
  return {
    ...item,
    updatedAt: "",
    referenceCount: item.inUse ? 1 : 0,
  }
}

/**
 * Visual Media Library slot (Step 8): submits the selected Media UUID (or `""`)
 * through a controlled hidden input while showing a thumbnail/PDF card and a
 * same-origin searchable picker. Existence, soft-delete state, and MIME kind
 * remain authoritatively enforced by the service on save.
 */
export function MediaReferenceField({
  name,
  label,
  kindLabel,
  defaultValue,
  hint,
  kind = kindForMediaField(name),
}: {
  name: MediaReferenceFieldName
  label: string
  kindLabel: string
  defaultValue?: string | null
  hint?: string
  kind?: MediaPickerKind
}) {
  const { state: formState, fieldErrors, setIsDirty } = useCrudForm()
  const [value, setValue] = useState(defaultValue ?? "")
  const [summary, setSummary] = useState<MediaSummary | null>(null)
  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "missing" | "error"
  >("idle")
  const [pickerOpen, setPickerOpen] = useState(false)
  const lookupSeq = useRef(0)

  // Sync only when a fresh RSC payload supplies a different FK (redirect/reload).
  useEffect(() => {
    const next = defaultValue ?? ""
    setValue((current) => (current === next ? current : next))
  }, [defaultValue])

  useEffect(() => {
    if (!value) {
      setSummary(null)
      setLookupState("idle")
      return
    }
    if (summary && summary.id === value) return

    const seq = ++lookupSeq.current
    setLookupState("loading")
    let cancelled = false
    void getMediaSummaryAction(value).then((found) => {
      if (cancelled || seq !== lookupSeq.current) return
      if (found) {
        setSummary(found)
        setLookupState("idle")
      } else {
        setSummary(null)
        setLookupState("missing")
      }
    })
    return () => {
      cancelled = true
    }
    // `summary` is intentionally not a trigger: only `value` drives lookups.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const error = fieldErrors?.[name]?.[0]

  // Authoritative server rejection (e.g. trashed in another tab after selection):
  // drop any cached healthy preview once per failed action state so the slot
  // switches to the "no longer active" Replace / Clear state immediately.
  const handledFailureRef = useRef<unknown>(null)
  useEffect(() => {
    if (!formState || formState.ok || handledFailureRef.current === formState) {
      return
    }
    handledFailureRef.current = formState
    const message = formState.fieldErrors?.[name]?.[0]
    if (message && /not found|no longer available/i.test(message)) {
      setSummary(null)
      setLookupState("missing")
    }
  }, [formState, name])
  const noun = kind === "resume" ? "PDF" : kind === "image" ? "image" : "file"
  const help = hint ?? `Optional ${kindLabel} from the Media Library.`
  const hasUnresolvedError =
    lookupState === "missing" || lookupState === "error"
  const describedBy = describedByIds(name, {
    hint: true,
    error: Boolean(error) || hasUnresolvedError,
  })

  function choose(item: MediaPickerItem) {
    const changed = item.id !== value
    setValue(item.id)
    setSummary(summaryFromPicker(item))
    setLookupState("idle")
    setPickerOpen(false)
    if (changed) setIsDirty(true)
  }

  function clear() {
    if (!value) return
    setValue("")
    setSummary(null)
    setLookupState("idle")
    setIsDirty(true)
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <input
        id={name}
        type="hidden"
        name={name}
        value={value}
        data-controlled="true"
      />
      <div className="flex items-baseline justify-between gap-3">
        <Label id={`${name}-label`} htmlFor={`${name}-trigger`}>
          {label}
        </Label>
        <span className="text-xs text-muted-foreground">Optional</span>
      </div>

      {value && summary ? (
        <div className="flex min-w-0 items-center gap-3 rounded-2xl border bg-muted/20 p-2.5">
          <MediaThumb
            url={summary.url}
            mime={summary.mime}
            alt={summary.alt}
            className="size-16 shrink-0 rounded-xl border"
          />
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-sm font-medium"
              title={summary.filename}
            >
              {summary.filename}
            </p>
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {summary.alt}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {formatMediaBytes(summary.size)}
              {summary.width && summary.height
                ? ` · ${summary.width}×${summary.height}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <Button
              id={`${name}-trigger`}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPickerOpen(true)}
              aria-labelledby={`${name}-trigger ${name}-label`}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={describedBy}
              className="cursor-pointer rounded-full"
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              Change
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clear}
              aria-label={`Clear ${label.toLowerCase()}`}
              className="cursor-pointer rounded-full text-muted-foreground hover:text-destructive-strong"
            >
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              Clear
            </Button>
          </div>
        </div>
      ) : value ? (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-dashed p-3",
            hasUnresolvedError
              ? "border-amber-500/60 bg-amber-500/5"
              : "bg-muted/20"
          )}
        >
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted">
            {lookupState === "loading" ? (
              <Loader2Icon
                className="size-5 text-muted-foreground motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <CircleAlertIcon
                className="size-5 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {lookupState === "loading"
                ? "Loading linked media…"
                : "Linked media is no longer active"}
            </p>
            <p className="font-mono text-[11px] break-all text-muted-foreground">
              {value}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              id={`${name}-trigger`}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPickerOpen(true)}
              aria-labelledby={`${name}-trigger ${name}-label`}
              aria-invalid={Boolean(error) || hasUnresolvedError || undefined}
              aria-describedby={describedBy}
              className="cursor-pointer rounded-full"
            >
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clear}
              aria-label={`Clear ${label.toLowerCase()}`}
              className="cursor-pointer rounded-full"
            >
              Clear
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed bg-muted/15 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              {kind === "resume" ? (
                <FileTextIcon className="size-5" aria-hidden="true" />
              ) : (
                <ImagePlusIcon className="size-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">No {noun} selected</p>
              <p className="text-xs text-muted-foreground">{kindLabel}</p>
            </div>
          </div>
          <Button
            id={`${name}-trigger`}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPickerOpen(true)}
            aria-labelledby={`${name}-trigger ${name}-label`}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className="shrink-0 cursor-pointer rounded-full"
          >
            Choose {noun}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {help}
        </p>
        <Link
          href="/admin/media"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "link", size: "xs" }),
            "h-auto px-0 text-xs text-primary-strong"
          )}
        >
          Manage media
          <ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </div>

      {hasUnresolvedError && !error ? (
        <p
          id={`${name}-error`}
          className="text-xs font-medium text-amber-700 dark:text-amber-400"
        >
          This media record was trashed or removed. Replace it or clear the slot
          before saving.
        </p>
      ) : null}
      {error ? (
        <p
          id={`${name}-error`}
          className="text-xs font-medium text-destructive-strong"
        >
          {error}
        </p>
      ) : null}

      <MediaPickerDialog
        kind={kind}
        selectedId={value || undefined}
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={choose}
      />
    </div>
  )
}
