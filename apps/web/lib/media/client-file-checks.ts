import {
  ALLOWED_UPLOAD_MIMES,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_PIXELS,
  allowedUploadMimeSchema,
  filenameMatchesMime,
  kindForMime,
  safeMediaFilenameSchema,
  type AllowedUploadMime,
  type UploadKind,
} from "@workspace/schemas"

export const IMAGE_ACCEPT =
  "image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
export const PDF_ACCEPT = "application/pdf,.pdf"

export function normalizeBrowserMime(raw: string): AllowedUploadMime | null {
  const value = raw.split(";")[0]!.trim().toLowerCase()
  const normalized = value === "image/jpg" ? "image/jpeg" : value
  return allowedUploadMimeSchema.safeParse(normalized).data ?? null
}

export function validateFileBasics(
  file: File,
  kind: UploadKind
): { mime: AllowedUploadMime } | { error: string } {
  const nameCheck = safeMediaFilenameSchema.safeParse(file.name.trim())
  if (!nameCheck.success) {
    return {
      error:
        nameCheck.error.issues[0]?.message ??
        "Rename this file using a simple JPG, PNG, WebP, AVIF, or PDF filename.",
    }
  }
  if (file.size <= 0) return { error: "This file is empty." }
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: "Files must be 5 MB or smaller." }
  }

  let mime = normalizeBrowserMime(file.type)
  if (!mime && !file.type) {
    // Some OS file pickers omit type for AVIF/WebP; extension narrows only when unambiguous.
    const ext = file.name.split(".").pop()?.toLowerCase()
    const byExt: Record<string, AllowedUploadMime> = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      avif: "image/avif",
      pdf: "application/pdf",
    }
    mime = ext ? (byExt[ext] ?? null) : null
  }
  if (!mime || !ALLOWED_UPLOAD_MIMES.includes(mime)) {
    return { error: "Choose a JPG, PNG, WebP, AVIF, or PDF file." }
  }
  if (!filenameMatchesMime(file.name, mime)) {
    return { error: `The file extension does not match ${mime}.` }
  }
  if (kindForMime(mime) !== kind) {
    return {
      error:
        kind === "resume"
          ? "Resume uploads must be a PDF file."
          : "Choose an image file (JPG, PNG, WebP, or AVIF), or switch to Resume PDF.",
    }
  }
  return { mime }
}

export interface ImageDimensionResult {
  width: number | null
  height: number | null
  error?: string
}

/** Reads intrinsic dimensions in-browser; enforces the 40 MP bomb ceiling early. */
export async function readImageDimensions(
  file: File
): Promise<ImageDimensionResult> {
  let width = 0
  let height = 0
  try {
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(file)
      width = bitmap.width
      height = bitmap.height
      bitmap.close()
    } else {
      throw new Error("createImageBitmap unavailable")
    }
  } catch {
    const objectUrl = URL.createObjectURL(file)
    try {
      const loaded = await new Promise<{ width: number; height: number }>(
        (resolve, reject) => {
          const image = new Image()
          image.onload = () =>
            resolve({
              width: image.naturalWidth,
              height: image.naturalHeight,
            })
          image.onerror = () => reject(new Error("decode failed"))
          image.src = objectUrl
        }
      )
      width = loaded.width
      height = loaded.height
    } catch {
      return {
        width: null,
        height: null,
        error:
          "Dimensions could not be previewed in this browser. Storage will still verify the file signature.",
      }
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  if (width <= 0 || height <= 0) {
    return { width: null, height: null, error: "Invalid image dimensions." }
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    return {
      width: null,
      height: null,
      error: `This image is ${width}×${height}, above the 40-megapixel safety limit.`,
    }
  }
  return { width, height }
}

export async function sha256HexFile(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export interface DirectPutOptions {
  url: string
  file: File
  mime: AllowedUploadMime
  headers: Record<string, string>
  onProgress?: (percent: number) => void
  signal?: AbortSignal
  timeoutMs?: number
}

/**
 * Direct browser → R2 presigned PUT using XHR for real upload progress.
 * Error messages NEVER echo the presigned URL (which carries X-Amz-Credential).
 */
export function directPutWithProgress({
  url,
  file,
  mime,
  headers,
  onProgress,
  signal,
  timeoutMs = 120_000,
}: DirectPutOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let settled = false
    const fail = (message: string) => {
      if (settled) return
      settled = true
      signal?.removeEventListener("abort", onAbort)
      reject(new Error(message))
    }
    const onAbort = () => {
      xhr.abort()
      fail("Upload cancelled.")
    }

    xhr.open("PUT", url, true)
    xhr.timeout = timeoutMs
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== "authorization") {
        xhr.setRequestHeader(key, value)
      }
    }
    if (!Object.keys(headers).some((k) => k.toLowerCase() === "content-type")) {
      xhr.setRequestHeader("Content-Type", mime)
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(
          Math.min(99, Math.round((event.loaded / event.total) * 100))
        )
      }
    }
    xhr.onload = () => {
      if (settled) return
      if (xhr.status >= 200 && xhr.status < 300) {
        settled = true
        signal?.removeEventListener("abort", onAbort)
        onProgress?.(100)
        resolve()
        return
      }
      if (xhr.status === 403) {
        fail(
          "Storage rejected the upload signature or it expired. Start the upload again."
        )
        return
      }
      fail(`Storage upload failed (HTTP ${xhr.status}). Please try again.`)
    }
    xhr.onerror = () =>
      fail(
        "Could not reach media storage. Check your connection and that the R2 bucket CORS policy allows PUT from this admin origin."
      )
    xhr.ontimeout = () => fail("The upload timed out. Please try again.")
    xhr.onabort = () => fail("Upload cancelled.")

    if (signal?.aborted) {
      onAbort()
      return
    }
    signal?.addEventListener("abort", onAbort, { once: true })
    xhr.send(file)
  })
}
