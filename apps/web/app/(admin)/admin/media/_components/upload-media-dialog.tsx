"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  confirmMediaUploadAction,
  presignMediaUploadAction,
} from "@workspace/actions/media"
import {
  MAX_IMAGE_BYTES,
  filenameStem,
  formatMediaBytes,
  type ActionResult,
  type AllowedUploadMime,
  type MediaAsset,
  type PresignUploadResult,
  type UploadKind,
} from "@workspace/schemas"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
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
import { cn } from "@workspace/ui/lib/utils"
import {
  CircleAlertIcon,
  CloudUploadIcon,
  FileTextIcon,
  ImageIcon,
  InfoIcon,
  Loader2Icon,
  XIcon,
} from "lucide-react"

import { useAdminNotice } from "@/components/admin/crud/notice-provider"
import {
  IMAGE_ACCEPT,
  PDF_ACCEPT,
  directPutWithProgress,
  readImageDimensions,
  sha256HexFile,
  validateFileBasics,
} from "@/lib/media/client-file-checks"

type UploadPhase = "idle" | "preparing" | "signing" | "uploading" | "verifying"

type UploadFailure = Extract<ActionResult<never>, { ok: false }>

const PHASE_LABEL: Record<Exclude<UploadPhase, "idle">, string> = {
  preparing: "Hashing file & checking dimensions…",
  signing: "Creating a short-lived upload session…",
  uploading: "Uploading directly to storage…",
  verifying: "Verifying size, type & file signature…",
}

function resetFailure(
  error: string,
  fieldErrors?: Record<string, string[]>
): UploadFailure {
  return { ok: false, error, correlationId: "", fieldErrors }
}

export function UploadMediaDialog({
  open,
  onOpenChange,
  defaultKind = "image",
  storageReady,
  missingKeys,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultKind?: UploadKind
  storageReady: boolean
  missingKeys: string[]
}) {
  const router = useRouter()
  const notify = useAdminNotice()
  const uid = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const [kind, setKind] = useState<UploadKind>(defaultKind)
  const [file, setFile] = useState<File | null>(null)
  const [mime, setMime] = useState<AllowedUploadMime | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dimensions, setDimensions] = useState<{
    width: number | null
    height: number | null
    note?: string
  }>({ width: null, height: null })
  const [alt, setAlt] = useState("")
  const [dragging, setDragging] = useState(false)
  const [phase, setPhase] = useState<UploadPhase>("idle")
  const [progress, setProgress] = useState(0)
  const [failure, setFailure] = useState<UploadFailure | null>(null)
  const [uploadedSession, setUploadedSession] = useState<{
    presigned: PresignUploadResult
    checksum: string
  } | null>(null)
  const [, startRefresh] = useTransition()

  const busy = phase !== "idle"

  // Reset ONLY on the closed → open transition (never when `busy` flips back to
  // false, which would otherwise erase a presign/confirm failure in-place).
  const wasOpenRef = useRef(false)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setKind(defaultKind)
      setFailure(null)
      setFile(null)
      setMime(null)
      setAlt("")
      setDimensions({ width: null, height: null })
      setProgress(0)
      setUploadedSession(null)
    }
    wasOpenRef.current = open
  }, [open, defaultKind])

  useEffect(() => {
    if (!file || mime === "application/pdf") {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file, mime])

  // Abort any in-flight PUT if the component unmounts mid-upload.
  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  async function selectFile(candidate: File | null | undefined) {
    if (!candidate || busy) return
    setFailure(null)
    setUploadedSession(null)
    setProgress(0)

    const basic = validateFileBasics(candidate, kind)
    if ("error" in basic) {
      setFailure(resetFailure(basic.error))
      return
    }
    if (basic.mime === "application/pdf") {
      setFile(candidate)
      setMime(basic.mime)
      setDimensions({ width: null, height: null })
      setAlt(filenameStem(candidate.name))
      return
    }

    const dims = await readImageDimensions(candidate)
    if (
      dims.error &&
      dims.width === null &&
      /limit|invalid/i.test(dims.error)
    ) {
      setFailure(resetFailure(dims.error))
      return
    }
    setFile(candidate)
    setMime(basic.mime)
    setDimensions({
      width: dims.width,
      height: dims.height,
      note: dims.error,
    })
    setAlt(filenameStem(candidate.name))
  }

  function switchKind(next: UploadKind) {
    if (busy || next === kind) return
    setKind(next)
    setFailure(null)
    setUploadedSession(null)
    if (file && mime) {
      const stillValid =
        (next === "resume" && mime === "application/pdf") ||
        (next === "image" && mime !== "application/pdf")
      if (!stillValid) {
        setFile(null)
        setMime(null)
        setAlt("")
        setDimensions({ width: null, height: null })
      }
    }
  }

  async function verifyUploaded(
    currentFile: File,
    currentMime: AllowedUploadMime,
    session: { presigned: PresignUploadResult; checksum: string }
  ) {
    setPhase("verifying")
    const trimmedAlt = alt.trim()
    const result = await confirmMediaUploadAction({
      key: session.presigned.key,
      grant: session.presigned.grant,
      expectedMime: currentMime,
      kind,
      alt: trimmedAlt,
      width: kind === "image" ? dimensions.width : null,
      height: kind === "image" ? dimensions.height : null,
      checksum: session.checksum,
    })
    if (!result.ok) {
      setPhase("idle")
      setFailure(result)
      // Validation failures about the object itself cannot be fixed by re-verifying.
      if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
        setUploadedSession(null)
      }
      return
    }
    finishSuccess(result.data.asset, result.data.idempotent)
  }

  function finishSuccess(asset: MediaAsset, idempotent: boolean) {
    setPhase("idle")
    setProgress(100)
    notify({
      kind: "success",
      title: idempotent ? "Already in your library" : "Upload complete",
      description: `${asset.filename} (${formatMediaBytes(asset.size)}) is ready to use.`,
    })
    setFile(null)
    setMime(null)
    setAlt("")
    setDimensions({ width: null, height: null })
    setUploadedSession(null)
    setFailure(null)
    onOpenChange(false)
    startRefresh(() => router.refresh())
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !storageReady) return
    setFailure(null)

    const trimmedAlt = alt.trim()
    if (kind === "image" && !trimmedAlt) {
      setFailure(
        resetFailure("Add alt text describing this image.", {
          alt: ["Add alt text describing this image"],
        })
      )
      return
    }
    if (!file || !mime) {
      setFailure(resetFailure("Choose a file to upload first."))
      return
    }
    if (uploadedSession) {
      await verifyUploaded(file, mime, uploadedSession)
      return
    }

    const controller = new AbortController()
    abortRef.current = controller
    try {
      setPhase("preparing")
      const checksum = await sha256HexFile(file)
      if (controller.signal.aborted) throw new Error("Upload cancelled.")

      setPhase("signing")
      const presignResult = await presignMediaUploadAction({
        filename: file.name.trim(),
        mime,
        size: file.size,
        kind,
        alt: trimmedAlt,
      })
      if (!presignResult.ok) {
        setPhase("idle")
        setFailure(presignResult)
        return
      }
      const presigned = presignResult.data

      setPhase("uploading")
      setProgress(0)
      await directPutWithProgress({
        url: presigned.uploadUrl,
        file,
        mime,
        headers: presigned.headers,
        onProgress: setProgress,
        signal: controller.signal,
      })
      if (controller.signal.aborted) throw new Error("Upload cancelled.")

      const session = { presigned, checksum }
      setUploadedSession(session)
      await verifyUploaded(file, mime, session)
    } catch (error) {
      setPhase("idle")
      setFailure(
        resetFailure(
          error instanceof Error
            ? error.message
            : "Upload failed. Please try again."
        )
      )
    } finally {
      abortRef.current = null
    }
  }

  const fieldErrors = failure?.fieldErrors
  const altId = `${uid}-alt`
  const fileId = `${uid}-file`

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (phase === "signing" || phase === "uploading")) {
          abortRef.current?.abort()
        }
        if (!next && phase === "verifying") return
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Upload to Media Library</DialogTitle>
          <DialogDescription>
            JPG, PNG, WebP, AVIF, or PDF up to{" "}
            {formatMediaBytes(MAX_IMAGE_BYTES)}. Files upload directly to
            Cloudflare R2, then the server verifies stored size, Content-Type,
            and magic bytes before saving.
          </DialogDescription>
        </DialogHeader>

        {!storageReady ? (
          <Alert
            className="mt-4 border-amber-500/40 bg-amber-500/5"
            role="status"
          >
            <InfoIcon
              aria-hidden="true"
              className="text-amber-600 dark:text-amber-400"
            />
            <AlertTitle>Media storage is not configured</AlertTitle>
            <AlertDescription>
              Browsing, alt-text editing, and reference checks still work. To
              enable uploads, configure{" "}
              <code className="text-xs">
                {missingKeys.length > 0
                  ? missingKeys.join(", ")
                  : "valid Cloudflare R2 variables"}
              </code>{" "}
              on the server (names only — never paste secrets here).
            </AlertDescription>
          </Alert>
        ) : null}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-4 flex flex-col gap-4"
        >
          <div
            role="group"
            aria-label="Upload type"
            className="flex w-fit items-center gap-1 rounded-full bg-muted/70 p-1"
          >
            {(
              [
                ["image", "Image", ImageIcon],
                ["resume", "Resume / PDF", FileTextIcon],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                disabled={busy}
                aria-pressed={kind === value}
                onClick={() => switchKind(value)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                  kind === value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <input
            ref={fileInputRef}
            id={fileId}
            type="file"
            aria-label={
              kind === "resume"
                ? "Choose a PDF file to upload"
                : "Choose an image file to upload"
            }
            accept={kind === "resume" ? PDF_ACCEPT : IMAGE_ACCEPT}
            disabled={!storageReady || busy}
            onChange={(event) => {
              void selectFile(event.target.files?.[0])
              event.target.value = ""
            }}
            className="sr-only"
          />

          {file && mime ? (
            <div className="flex min-w-0 items-center gap-3 rounded-2xl border bg-muted/20 p-3">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob: preview before upload
                <img
                  src={previewUrl}
                  alt=""
                  className="size-16 shrink-0 rounded-xl border object-cover"
                />
              ) : (
                <span className="flex size-16 shrink-0 items-center justify-center rounded-xl border bg-muted text-muted-foreground">
                  <FileTextIcon className="size-6" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={file.name}>
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {mime} · {formatMediaBytes(file.size)}
                  {dimensions.width && dimensions.height
                    ? ` · ${dimensions.width}×${dimensions.height}`
                    : ""}
                </p>
                {dimensions.note ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {dimensions.note}
                  </p>
                ) : null}
              </div>
              {!busy ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    setFile(null)
                    setMime(null)
                    setAlt("")
                    setDimensions({ width: null, height: null })
                    setUploadedSession(null)
                    setFailure(null)
                  }}
                  aria-label="Remove selected file"
                  className="shrink-0 cursor-pointer rounded-full"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              disabled={!storageReady || busy}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault()
                if (storageReady && !busy) setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                void selectFile(event.dataTransfer.files?.[0])
              }}
              aria-describedby={`${fileId}-hint`}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-8 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55",
                dragging
                  ? "border-primary bg-primary-soft/40"
                  : "bg-muted/15 hover:border-foreground/35 hover:bg-muted/25"
              )}
            >
              <CloudUploadIcon
                className="size-7 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="text-sm font-medium">
                {kind === "resume"
                  ? "Drop a PDF here, or choose a file"
                  : "Drop an image here, or choose a file"}
              </span>
              <span
                id={`${fileId}-hint`}
                className="text-xs text-muted-foreground"
              >
                {kind === "resume"
                  ? "PDF only · up to 5 MB"
                  : "JPG, PNG, WebP, or AVIF · up to 5 MB · max 40 MP"}
              </span>
            </button>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={altId}>
                {kind === "image" ? "Alt text" : "Document title"}
                {kind === "image" ? (
                  <>
                    {" "}
                    <span
                      aria-hidden="true"
                      className="text-destructive-strong"
                    >
                      *
                    </span>
                    <span className="sr-only"> (required)</span>
                  </>
                ) : null}
              </Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {alt.length}/300
              </span>
            </div>
            {kind === "image" ? (
              <Textarea
                id={altId}
                name="alt"
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
                disabled={busy}
                required
                rows={2}
                maxLength={300}
                placeholder="Describe what is visible and its context (not 'image of…')"
                aria-invalid={Boolean(fieldErrors?.alt) || undefined}
                aria-describedby={
                  fieldErrors?.alt ? `${altId}-error` : `${altId}-hint`
                }
              />
            ) : (
              <Input
                id={altId}
                name="alt"
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
                disabled={busy}
                maxLength={300}
                placeholder="e.g. Salim Shaikh — Curriculum Vitae"
              />
            )}
            {kind === "image" && !fieldErrors?.alt ? (
              <p id={`${altId}-hint`} className="text-xs text-muted-foreground">
                Required before upload so no image enters the library without
                accessible text.
              </p>
            ) : null}
            {fieldErrors?.alt ? (
              <p
                id={`${altId}-error`}
                className="text-xs font-medium text-destructive-strong"
              >
                {fieldErrors.alt[0]}
              </p>
            ) : null}
          </div>

          {busy ? (
            <div className="flex flex-col gap-2" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Loader2Icon
                    className="size-3.5 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  {PHASE_LABEL[phase]}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {phase === "uploading" ? `${progress}%` : ""}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={phase === "uploading" ? progress : undefined}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    "h-full rounded-full bg-primary transition-[width] duration-150",
                    phase !== "uploading" && "w-1/3 motion-safe:animate-pulse"
                  )}
                  style={
                    phase === "uploading"
                      ? { width: `${Math.max(4, progress)}%` }
                      : undefined
                  }
                />
              </div>
            </div>
          ) : null}

          {failure ? (
            <Alert variant="destructive" role="alert" tabIndex={-1}>
              <CircleAlertIcon aria-hidden="true" />
              <AlertTitle>{failure.error}</AlertTitle>
              <AlertDescription>
                {uploadedSession ? (
                  <>
                    The file already reached storage. Fix any editable field
                    above, or retry verification without uploading twice.
                    {failure.correlationId ? (
                      <>
                        {" "}
                        Reference: <code>{failure.correlationId}</code>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    Upload sessions expire after 10 minutes; unconfirmed objects
                    are never added to your library.
                    {failure.correlationId ? (
                      <>
                        {" "}
                        Reference: <code>{failure.correlationId}</code>
                      </>
                    ) : null}
                  </>
                )}
              </AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            {busy ? (
              <Button
                type="button"
                variant="outline"
                disabled={phase === "verifying"}
                onClick={() => abortRef.current?.abort()}
                className="cursor-pointer rounded-full"
              >
                Cancel upload
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="cursor-pointer rounded-full"
              >
                Close
              </Button>
            )}
            <Button
              type="submit"
              disabled={!storageReady || busy || !file}
              className="cursor-pointer rounded-full"
            >
              {busy ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CloudUploadIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {uploadedSession && !busy
                ? "Retry verification"
                : kind === "image"
                  ? "Upload image"
                  : "Upload PDF"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
