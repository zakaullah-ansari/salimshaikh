"use client"

import { useEffect, useId, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  updateMediaMetadataAction,
  type MediaUpdateOutcome,
} from "@workspace/actions/media"
import {
  extensionsForMime,
  formatMediaBytes,
  type ActionResult,
  type MediaListItem,
} from "@workspace/schemas"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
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
import { Textarea } from "@workspace/ui/components/textarea"
import {
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  ExternalLinkIcon,
  Link2Icon,
  Loader2Icon,
  ShieldAlertIcon,
} from "lucide-react"

import { MediaThumb } from "@/components/admin/media/media-thumb"
import { useAdminNotice } from "@/components/admin/crud/notice-provider"
import { FormAlert, FormField } from "@/components/admin/crud/form-primitives"

type EditState = ActionResult<MediaUpdateOutcome> | null

export function MediaEditDialog({
  item,
  open,
  onOpenChange,
}: {
  item: MediaListItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const notify = useAdminNotice()
  const uid = useId()
  const [alt, setAlt] = useState("")
  const [filename, setFilename] = useState("")
  const [revision, setRevision] = useState("")
  const [state, setState] = useState<EditState>(null)
  const [copied, setCopied] = useState<"url" | "id" | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (open && item) {
      setAlt(item.alt)
      setFilename(item.filename)
      setRevision(item.updatedAt.toISOString())
      setState(null)
      setCopied(null)
    }
  }, [open, item])

  if (!item) return null

  const isPdf = item.mime === "application/pdf"
  const isTrashed = item.deletedAt !== null
  const allowedExt = extensionsForMime(item.mime)
    .map((ext) => `.${ext}`)
    .join(" or ")
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined
  const isConflict =
    state && !state.ok && /changed in another tab/i.test(state.error)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !item) return
    setState(null)
    startTransition(async () => {
      const result = await updateMediaMetadataAction({
        id: item.id,
        alt,
        filename,
        expectedUpdatedAt: revision,
      })
      if (result.ok) {
        setRevision(result.data.after.updatedAt.toISOString())
        notify({
          kind: "success",
          title: "Media details saved",
          description: result.data.after.filename,
        })
        onOpenChange(false)
        router.refresh()
      } else {
        setState(result)
      }
    })
  }

  async function copyText(kind: "url" | "id", text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 1500)
    } catch {
      // Selectable text remains visible if clipboard permission is denied.
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Media details & references</DialogTitle>
          <DialogDescription>
            Alt text is used wherever this file appears. Renaming changes the
            library label only — the stored object URL keeps its{" "}
            <code>{allowedExt}</code> format.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex min-w-0 items-center gap-3 rounded-2xl border bg-muted/20 p-3">
          <MediaThumb
            url={item.url}
            mime={item.mime}
            alt={item.alt}
            className="size-20 shrink-0 rounded-xl border"
          />
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <dt className="text-muted-foreground">Type</dt>
            <dd className="font-mono">{item.mime}</dd>
            <dt className="text-muted-foreground">Size</dt>
            <dd>{formatMediaBytes(item.size)}</dd>
            <dt className="text-muted-foreground">Dimensions</dt>
            <dd>
              {item.width && item.height
                ? `${item.width} × ${item.height}`
                : isPdf
                  ? "PDF document"
                  : "Not recorded"}
            </dd>
            <dt className="text-muted-foreground">Added</dt>
            <dd>{new Date(item.createdAt).toLocaleDateString()}</dd>
          </dl>
        </div>

        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 rounded-xl bg-muted/40 px-3 py-2">
          <span
            className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground"
            title={item.url}
          >
            {item.url}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void copyText("url", item.url)}
              className="cursor-pointer rounded-full"
            >
              {copied === "url" ? (
                <CheckIcon
                  data-icon="inline-start"
                  aria-hidden="true"
                  className="text-primary-strong"
                />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copied === "url" ? "Copied URL" : "Copy URL"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void copyText("id", item.id)}
              className="cursor-pointer rounded-full"
            >
              {copied === "id" ? (
                <CheckIcon
                  data-icon="inline-start"
                  aria-hidden="true"
                  className="text-primary-strong"
                />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copied === "id" ? "Copied ID" : "Copy ID"}
            </Button>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium text-primary-strong underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Open
              <ExternalLinkIcon className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-4 flex flex-col gap-4"
        >
          {isTrashed ? (
            <Alert role="status">
              <ShieldAlertIcon aria-hidden="true" />
              <AlertTitle>This file is in Trash</AlertTitle>
              <AlertDescription>
                Details are read-only. Restore the file to edit its alt text or
                filename, or unlink any references below before permanent
                deletion.
              </AlertDescription>
            </Alert>
          ) : null}
          <FormAlert state={state} />
          {isConflict && state && !state.ok ? (
            <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Your edits above are preserved. Reload to compare against the
                latest saved version.
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  onOpenChange(false)
                  router.refresh()
                }}
                className="cursor-pointer rounded-full"
              >
                Close & reload latest
              </Button>
            </div>
          ) : null}

          <FormField
            id={`${uid}-alt`}
            label={isPdf ? "Title / accessible label" : "Alt text"}
            required
            hint={
              isPdf
                ? "Used as the document title in pickers and download links (1–300 characters)."
                : "Describe the image for screen readers and social previews (1–300 characters)."
            }
            error={fieldErrors?.alt?.[0]}
          >
            <Textarea
              id={`${uid}-alt`}
              name="alt"
              value={alt}
              onChange={(event) => setAlt(event.target.value)}
              rows={2}
              maxLength={300}
              required
              disabled={pending || isTrashed}
              readOnly={isTrashed}
              aria-invalid={Boolean(fieldErrors?.alt) || undefined}
            />
          </FormField>

          <FormField
            id={`${uid}-filename`}
            label="Filename"
            required
            hint={`Keep the ${allowedExt} extension to match ${item.mime}.`}
            error={fieldErrors?.filename?.[0]}
          >
            <Input
              id={`${uid}-filename`}
              name="filename"
              value={filename}
              onChange={(event) => setFilename(event.target.value)}
              maxLength={180}
              required
              disabled={pending || isTrashed}
              readOnly={isTrashed}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors?.filename) || undefined}
            />
          </FormField>

          <section
            aria-labelledby={`${uid}-refs-heading`}
            className="flex flex-col gap-2 rounded-2xl border p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id={`${uid}-refs-heading`}
                className="inline-flex items-center gap-1.5 text-sm font-medium"
              >
                <Link2Icon
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Used by ({item.references.length})
              </h3>
              {item.references.length > 0 ? (
                <Badge variant="secondary">Protected from deletion</Badge>
              ) : (
                <Badge variant="outline">Unreferenced</Badge>
              )}
            </div>
            {item.references.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No profile, settings, article, blog, or certification currently
                links this file.
              </p>
            ) : (
              <>
                <ul className="flex flex-col gap-2">
                  {item.references.map((ref) => (
                    <li
                      key={`${ref.entity}-${ref.entityId}-${ref.field}`}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <Link
                          href={ref.adminHref}
                          className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {ref.label}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {ref.status ? (
                            <Badge
                              variant="outline"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              {ref.status}
                            </Badge>
                          ) : null}
                          {ref.ownerDeleted ? (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              Owner soft-deleted
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {ref.field}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldAlertIcon
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  Unlink this file from every item above (including
                  soft-deleted/archived owners, whose foreign keys still protect
                  it) before moving it to trash or deleting it.
                </p>
              </>
            )}
          </section>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
              className="cursor-pointer rounded-full"
            >
              Cancel
            </Button>
            {!isTrashed ? (
              <Button
                type="submit"
                disabled={pending}
                className="cursor-pointer rounded-full"
              >
                {pending ? (
                  <Loader2Icon
                    data-icon="inline-start"
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : state && !state.ok && fieldErrors ? (
                  <CircleAlertIcon
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                ) : null}
                Save changes
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
