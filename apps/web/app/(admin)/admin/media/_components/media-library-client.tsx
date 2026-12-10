"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { restoreMediaAction } from "@workspace/actions/media"
import {
  MIME_PRIMARY_EXTENSION,
  formatMediaBytes,
  type MediaListItem,
  type MediaListQuery,
  type UploadKind,
} from "@workspace/schemas"
import { Badge } from "@workspace/ui/components/badge"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  CheckIcon,
  CopyIcon,
  ImagesIcon,
  Link2Icon,
  Loader2Icon,
  LockIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"

import { PageHeader } from "@/components/admin/page-header"
import { EmptyState } from "@/components/admin/crud/empty-state"
import { useAdminNotice } from "@/components/admin/crud/notice-provider"
import { MediaThumb } from "@/components/admin/media/media-thumb"
import { HardDeleteMediaDialog, TrashMediaDialog } from "./media-delete-dialogs"
import { MediaEditDialog } from "./media-edit-dialog"
import { UploadMediaDialog } from "./upload-media-dialog"

export function MediaLibraryClient({
  items,
  query,
  hasAnyActive,
  hasAnyTrash,
  storageReady,
  missingKeys,
  toolbar,
  outOfRange,
  pagination,
}: {
  items: MediaListItem[]
  query: MediaListQuery
  hasAnyActive: boolean
  hasAnyTrash: boolean
  storageReady: boolean
  missingKeys: string[]
  toolbar: React.ReactNode
  outOfRange: React.ReactNode | null
  pagination: React.ReactNode
}) {
  const router = useRouter()
  const notify = useAdminNotice()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [editItem, setEditItem] = useState<MediaListItem | null>(null)
  const [trashItem, setTrashItem] = useState<MediaListItem | null>(null)
  const [deleteItem, setDeleteItem] = useState<MediaListItem | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const isTrash = query.view === "trash"
  const isFiltering = query.q.length > 0 || query.kind !== "all"
  const defaultUploadKind: UploadKind =
    query.kind === "resume" ? "resume" : "image"

  async function copyUrl(item: MediaListItem) {
    try {
      await navigator.clipboard.writeText(item.url)
      setCopiedId(item.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      notify({
        kind: "error",
        error:
          "Clipboard access was blocked. Open Details to copy the URL manually.",
      })
    }
  }

  function restore(item: MediaListItem) {
    if (restoringId) return
    setRestoringId(item.id)
    startTransition(async () => {
      const result = await restoreMediaAction({ id: item.id })
      setRestoringId(null)
      if (result.ok) {
        notify({
          kind: "success",
          title: "Restored to library",
          description: item.filename,
        })
        router.refresh()
      } else {
        notify({
          kind: "error",
          error: result.error,
          correlationId: result.correlationId,
        })
      }
    })
  }

  const uploadButton = (
    <Button
      type="button"
      onClick={() => setUploadOpen(true)}
      className="cursor-pointer rounded-full"
    >
      <UploadIcon data-icon="inline-start" aria-hidden="true" />
      Upload media
    </Button>
  )

  let body: React.ReactNode
  if (outOfRange) {
    body = outOfRange
  } else if (items.length === 0 && isFiltering) {
    body = (
      <EmptyState
        icon={ImagesIcon}
        title="No matching media"
        description="No files in this view match the current type filter and search."
        action={
          <Link
            href={isTrash ? "/admin/media?view=trash" : "/admin/media"}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-full"
            )}
          >
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Clear filters
          </Link>
        }
      />
    )
  } else if (items.length === 0 && isTrash) {
    body = (
      <EmptyState
        icon={Trash2Icon}
        title="Trash is empty"
        description={
          hasAnyActive
            ? "Unreferenced files you move to trash appear here until you restore or permanently delete them."
            : "No trashed media files."
        }
        action={
          <Link
            href="/admin/media"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-full"
            )}
          >
            Back to library
          </Link>
        }
      />
    )
  } else if (items.length === 0 && !hasAnyActive && !hasAnyTrash) {
    body = (
      <EmptyState
        icon={ImagesIcon}
        title="Your media library is empty"
        description={
          storageReady
            ? "Upload portrait photos, cover images, or a resume PDF (up to 5 MB). Alt text is captured before upload."
            : "Uploads are disabled until Cloudflare R2 is configured. Click Upload media to see which variable names are missing."
        }
        action={uploadButton}
      />
    )
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={ImagesIcon}
        title="No active media files"
        description="All files are currently in Trash, or none match this view."
        action={uploadButton}
      />
    )
  } else {
    body = (
      <ul
        aria-label={isTrash ? "Trashed media files" : "Media library files"}
        className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {items.map((item) => {
          const refCount = item.references.length
          const locked = refCount > 0
          const ext = MIME_PRIMARY_EXTENSION[item.mime].toUpperCase()
          return (
            <li
              key={item.id}
              data-media-card={item.id}
              className="flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card shadow-xs"
            >
              <div className="relative">
                <MediaThumb
                  url={item.url}
                  mime={item.mime}
                  alt={item.alt}
                  className="aspect-[16/10] w-full border-b"
                />
                <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
                  <Badge
                    variant="outline"
                    className="bg-background/90 text-foreground shadow-xs"
                  >
                    {item.mime === "application/pdf" ? "PDF" : ext}
                  </Badge>
                  {isTrash ? (
                    <Badge variant="outline" className="bg-background/90">
                      Trashed
                    </Badge>
                  ) : locked ? (
                    <button
                      type="button"
                      onClick={() => setEditItem(item)}
                      aria-label={`In use · ${refCount} — ${item.filename}: inspect ${refCount} reference${refCount === 1 ? "" : "s"}`}
                      className="cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <Badge className="gap-1 bg-background/95 text-foreground shadow-xs hover:bg-background">
                        <Link2Icon
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        In use · {refCount}
                      </Badge>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
                <div className="min-w-0">
                  <h2
                    className="truncate text-sm font-semibold"
                    title={item.filename}
                  >
                    {item.filename}
                  </h2>
                  <p className="mt-1 line-clamp-2 min-h-8 text-xs text-muted-foreground">
                    <span className="sr-only">
                      {item.mime === "application/pdf"
                        ? "Title: "
                        : "Alt text: "}
                    </span>
                    {item.alt}
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {formatMediaBytes(item.size)}
                  {item.width && item.height
                    ? ` · ${item.width}×${item.height}`
                    : ""}
                  {" · "}
                  {new Date(
                    isTrash && item.deletedAt ? item.deletedAt : item.createdAt
                  ).toLocaleDateString()}
                  {isTrash ? " (trashed)" : ""}
                </p>

                {locked ? (
                  <p
                    id={`lock-note-${item.id}`}
                    className="inline-flex items-start gap-1 text-[11px] text-muted-foreground"
                  >
                    <LockIcon
                      className="mt-0.5 size-3 shrink-0"
                      aria-hidden="true"
                    />
                    Unlink {refCount} reference{refCount === 1 ? "" : "s"} to{" "}
                    {isTrash ? "delete" : "trash"}.
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                  {!isTrash ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditItem(item)}
                        className="cursor-pointer rounded-full"
                      >
                        <PencilIcon
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        Details
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void copyUrl(item)}
                        aria-label={
                          copiedId === item.id
                            ? `Copied URL for ${item.filename}`
                            : `Copy URL for ${item.filename}`
                        }
                        className="cursor-pointer rounded-full"
                      >
                        {copiedId === item.id ? (
                          <CheckIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                            className="text-primary-strong"
                          />
                        ) : (
                          <CopyIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                        )}
                        {copiedId === item.id ? "Copied" : "Copy URL"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={locked}
                        aria-describedby={
                          locked ? `lock-note-${item.id}` : undefined
                        }
                        onClick={() => setTrashItem(item)}
                        className="ms-auto cursor-pointer rounded-full text-muted-foreground hover:text-destructive-strong"
                      >
                        <Trash2Icon
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        Trash
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={restoringId === item.id}
                        onClick={() => restore(item)}
                        className="cursor-pointer rounded-full"
                      >
                        {restoringId === item.id ? (
                          <Loader2Icon
                            data-icon="inline-start"
                            className="motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <RotateCcwIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                        )}
                        Restore
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditItem(item)}
                        className="cursor-pointer rounded-full"
                      >
                        <PencilIcon
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        Inspect
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={locked}
                        aria-describedby={
                          locked ? `lock-note-${item.id}` : undefined
                        }
                        onClick={() => setDeleteItem(item)}
                        className="ms-auto cursor-pointer rounded-full text-destructive-strong hover:bg-destructive/10"
                      >
                        <Trash2Icon
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        Delete permanently
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Media library"
        description="Cloudflare R2-backed images and PDFs with verified uploads, required alt text, and reference-safe trash & deletion."
        actions={!isTrash ? uploadButton : undefined}
      />

      {toolbar}
      {body}
      {!outOfRange && items.length > 0 ? pagination : null}

      <UploadMediaDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        defaultKind={defaultUploadKind}
        storageReady={storageReady}
        missingKeys={missingKeys}
      />
      <MediaEditDialog
        item={editItem}
        open={editItem !== null}
        onOpenChange={(open) => !open && setEditItem(null)}
      />
      <TrashMediaDialog
        item={trashItem}
        open={trashItem !== null}
        onOpenChange={(open) => !open && setTrashItem(null)}
      />
      <HardDeleteMediaDialog
        item={deleteItem}
        open={deleteItem !== null}
        onOpenChange={(open) => !open && setDeleteItem(null)}
      />
    </div>
  )
}
