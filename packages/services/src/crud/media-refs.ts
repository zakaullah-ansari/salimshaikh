import {
  ALLOWED_UPLOAD_MIMES,
  IMAGE_MIME_TYPES,
  RESUME_MIME_TYPE,
  type AllowedUploadMime,
} from "@workspace/schemas"
import { ServiceError } from "../errors"

export type MediaRefKind = "image" | "resume" | "any"

export interface MediaRefCheck {
  /** Form field key receiving inline errors, e.g. `avatarMediaId`. */
  field: string
  id: string | null | undefined
  kind: MediaRefKind
}

export interface MediaLookupRow {
  id: string
  mime: string
}

export interface MediaLookupClient {
  media: {
    findMany(args: {
      where: { id: { in: string[] }; deletedAt: null }
      select: { id: true; mime: true }
    }): Promise<MediaLookupRow[]>
  }
}

export const IMAGE_REF_KIND: MediaRefKind = "image"
export const RESUME_REF_KIND: MediaRefKind = "resume"

function acceptsMime(kind: MediaRefKind, mime: string): boolean {
  if (kind === "image") {
    return (IMAGE_MIME_TYPES as readonly string[]).includes(mime)
  }
  if (kind === "resume") return mime === RESUME_MIME_TYPE
  return (ALLOWED_UPLOAD_MIMES as readonly AllowedUploadMime[]).includes(
    mime as AllowedUploadMime
  )
}

function kindMessage(kind: MediaRefKind): string {
  if (kind === "image") return "Choose a JPG, PNG, WebP, or AVIF image."
  if (kind === "resume") return "Choose a PDF file from the media library."
  return "Choose a supported image or PDF file."
}

/**
 * Validates optional Media foreign keys before any write:
 * - Target row must exist and NOT be soft-deleted (`deletedAt: null`).
 * - Image slots reject PDFs; resume slots require `application/pdf`.
 * Returns field-scoped `VALIDATION` errors; raw DB errors stay on `cause`.
 */
export function createMediaRefValidator(db: MediaLookupClient) {
  return async function validateMediaRefs(
    checks: readonly MediaRefCheck[]
  ): Promise<void> {
    const active = checks.filter(
      (check): check is MediaRefCheck & { id: string } =>
        typeof check.id === "string" && check.id.length > 0
    )
    if (active.length === 0) return

    const ids = [...new Set(active.map((check) => check.id))]
    const rows = await db.media.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, mime: true },
    })
    const byId = new Map(rows.map((row) => [row.id, row]))

    const fieldErrors: Record<string, string[]> = {}
    for (const check of active) {
      const row = byId.get(check.id)
      if (!row) {
        ;(fieldErrors[check.field] ??= []).push(
          "Media item not found or no longer available."
        )
      } else if (!acceptsMime(check.kind, row.mime)) {
        ;(fieldErrors[check.field] ??= []).push(kindMessage(check.kind))
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ServiceError(
        "VALIDATION",
        "Check the selected media items and try again.",
        { fieldErrors }
      )
    }
  }
}
