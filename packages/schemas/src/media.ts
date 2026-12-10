import { z } from "zod"
import { singletonRevisionSchema, statusSchema, uuidSchema } from "./common"
import type { SearchParamsInput } from "./crud"

export const IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const
export const RESUME_MIME_TYPE = "application/pdf" as const
export const ALLOWED_UPLOAD_MIMES = [
  ...IMAGE_MIME_TYPES,
  RESUME_MIME_TYPE,
] as const
export type AllowedUploadMime = (typeof ALLOWED_UPLOAD_MIMES)[number]
export const allowedUploadMimeSchema = z.enum(ALLOWED_UPLOAD_MIMES)

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB (locked)
export const MAX_PDF_BYTES = 5 * 1024 * 1024 // 5 MB cap kept uniform
/** Decompression-bomb ceiling when client dimensions are supplied (40 MP). */
export const MAX_IMAGE_PIXELS = 40_000_000

const extensionPattern = /\.(jpe?g|png|webp|avif|pdf)$/i

export const MIME_PRIMARY_EXTENSION: Record<AllowedUploadMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
}

export function extensionsForMime(mime: AllowedUploadMime): readonly string[] {
  return mime === "image/jpeg"
    ? ["jpg", "jpeg"]
    : [MIME_PRIMARY_EXTENSION[mime]]
}

export function filenameExtension(filename: string): string {
  const index = filename.lastIndexOf(".")
  return index < 0 ? "" : filename.slice(index + 1).toLowerCase()
}

export function filenameMatchesMime(
  filename: string,
  mime: AllowedUploadMime
): boolean {
  const ext = filenameExtension(filename)
  return (extensionsForMime(mime) as readonly string[]).includes(ext)
}

/** Human-readable stem used for default PDF titles / editable alt suggestions. */
export function filenameStem(filename: string): string {
  const stem = filename.replace(/\.[^.]+$/, "")
  const cleaned = stem.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
  return (cleaned || "Document").slice(0, 300)
}

export const safeMediaFilenameSchema = z
  .string()
  .trim()
  .min(1, "Filename is required")
  .max(180, "Filename is too long")
  .refine(
    (name) =>
      !/[\\/]/.test(name) &&
      !/[\u0000-\u001f\u007f]/.test(name) &&
      !name.startsWith(".") &&
      !/[.\s]$/.test(name),
    { message: "Invalid filename" }
  )
  .refine((name) => extensionPattern.test(name), {
    message: "Use a JPG, PNG, WebP, AVIF, or PDF file",
  })

export const uploadKindSchema = z.enum(["image", "resume"]).default("image")
export type UploadKind = z.infer<typeof uploadKindSchema>

export function kindForMime(mime: AllowedUploadMime): UploadKind {
  return mime === RESUME_MIME_TYPE ? "resume" : "image"
}

/**
 * Magic-byte content sniffer (first 32+ bytes). Prevents renamed executables /
 * HTML from passing a spoofed `Content-Type` header at upload-confirm time.
 */
export function sniffMediaMime(
  bytes: Uint8Array | ArrayLike<number>
): AllowedUploadMime | null {
  const at = (i: number) => (bytes[i] ?? -1) & 0xff
  const ascii = (start: number, length: number) =>
    Array.from({ length }, (_, k) => String.fromCharCode(at(start + k))).join(
      ""
    )

  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg"
  if (
    at(0) === 0x89 &&
    at(1) === 0x50 &&
    at(2) === 0x4e &&
    at(3) === 0x47 &&
    at(4) === 0x0d &&
    at(5) === 0x0a &&
    at(6) === 0x1a &&
    at(7) === 0x0a
  ) {
    return "image/png"
  }
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp"
  if (ascii(4, 4) === "ftyp") {
    const major = ascii(8, 4)
    if (major === "avif" || major === "avis") return "image/avif"
    const limit = Math.min(64, (bytes.length ?? 0) - 3)
    for (let i = 16; i < limit; i += 4) {
      const brand = ascii(i, 4)
      if (brand === "avif" || brand === "avis") return "image/avif"
    }
    return null
  }
  if (ascii(0, 5) === "%PDF-") return "application/pdf"
  return null
}

export const presignUploadInputSchema = z
  .strictObject({
    filename: safeMediaFilenameSchema,
    mime: z.enum(ALLOWED_UPLOAD_MIMES, {
      error: "Choose a JPG, PNG, WebP, AVIF, or PDF under 5 MB",
    }),
    size: z
      .number()
      .int()
      .positive("File is empty")
      .max(MAX_IMAGE_BYTES, "Files must be 5 MB or smaller"),
    kind: uploadKindSchema,
    alt: z.string().trim().max(300).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (!filenameMatchesMime(value.filename, value.mime)) {
      ctx.addIssue({
        code: "custom",
        path: ["filename"],
        message: `File extension must match ${value.mime}`,
      })
    }
    if (value.kind === "resume" && value.mime !== RESUME_MIME_TYPE) {
      ctx.addIssue({
        code: "custom",
        path: ["mime"],
        message: "Resume uploads must be a PDF",
      })
    }
    if (value.kind === "image" && value.mime === RESUME_MIME_TYPE) {
      ctx.addIssue({
        code: "custom",
        path: ["mime"],
        message: "Choose an image file for image uploads",
      })
    }
    if (value.kind === "image" && value.alt.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["alt"],
        message: "Add alt text describing this image",
      })
    }
  })
export type PresignUploadInput = z.infer<typeof presignUploadInputSchema>

export const uploadKeySchema = z
  .string()
  .regex(/^uploads\/\d{4}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|pdf)$/, {
    message: "Invalid upload key",
  })

export const confirmUploadInputSchema = z
  .strictObject({
    key: uploadKeySchema,
    /** Server-issued HMAC grant binding key + filename + mime + size + actor. */
    grant: z.string().min(40).max(4096),
    expectedMime: z.enum(ALLOWED_UPLOAD_MIMES),
    kind: uploadKindSchema,
    alt: z.string().trim().max(300).default(""),
    width: z.number().int().positive().max(20_000).optional().nullable(),
    height: z.number().int().positive().max(20_000).optional().nullable(),
    checksum: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional()
      .nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "image" && value.alt.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["alt"],
        message: "Add alt text describing this image",
      })
    }
    if (
      value.kind === "image" &&
      value.width &&
      value.height &&
      value.width * value.height > MAX_IMAGE_PIXELS
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["width"],
        message: "Image dimensions exceed the 40-megapixel limit",
      })
    }
  })
export type ConfirmUploadInput = z.infer<typeof confirmUploadInputSchema>

export const mediaSchema = z.strictObject({
  id: uuidSchema,
  filename: z.string().min(1),
  key: uploadKeySchema,
  mime: z.enum(ALLOWED_UPLOAD_MIMES),
  size: z.number().int().positive(),
  url: z.url(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  alt: z.string().min(1).max(300),
  checksum: z.string().nullable(),
  uploadedById: uuidSchema.nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
})
export type MediaAsset = z.infer<typeof mediaSchema>

export const MEDIA_REFERENCE_ENTITIES = [
  "Profile",
  "Settings",
  "Article",
  "Blog",
  "Certification",
] as const
export const mediaReferenceSchema = z.strictObject({
  entity: z.enum(MEDIA_REFERENCE_ENTITIES),
  /** Singleton key or content UUID. */
  entityId: z.string(),
  field: z.enum([
    "avatarMediaId",
    "resumeMediaId",
    "ogImageMediaId",
    "coverMediaId",
    "mediaId",
  ]),
  label: z.string(),
  adminHref: z.string(),
  status: statusSchema.nullable(),
  /** True when the referencing content row itself is soft-deleted. */
  ownerDeleted: z.boolean(),
})
export type MediaReference = z.infer<typeof mediaReferenceSchema>

export const mediaListItemSchema = z.strictObject({
  ...mediaSchema.shape,
  references: z.array(mediaReferenceSchema),
})
export type MediaListItem = z.infer<typeof mediaListItemSchema>

export const mediaPickerItemSchema = z.strictObject({
  id: uuidSchema,
  filename: z.string().min(1),
  url: z.url(),
  mime: z.enum(ALLOWED_UPLOAD_MIMES),
  size: z.number().int().positive(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  alt: z.string().min(1).max(300),
  inUse: z.boolean(),
})
export type MediaPickerItem = z.infer<typeof mediaPickerItemSchema>

export const updateMediaInputSchema = z.strictObject({
  id: uuidSchema,
  alt: z.string().trim().min(1, "Alt text / title is required").max(300),
  filename: safeMediaFilenameSchema,
  expectedUpdatedAt: singletonRevisionSchema.optional(),
})
export type UpdateMediaInput = z.infer<typeof updateMediaInputSchema>

export const hardDeleteMediaInputSchema = z.strictObject({
  id: uuidSchema,
  confirmFilename: z.string().max(180),
})
export type HardDeleteMediaInput = z.infer<typeof hardDeleteMediaInputSchema>

export const mediaPickerKindSchema = z.enum(["image", "resume", "any"])
export type MediaPickerKind = z.infer<typeof mediaPickerKindSchema>

export const mediaPickerQuerySchema = z.strictObject({
  kind: mediaPickerKindSchema.default("any"),
  q: z.string().trim().max(120).default(""),
  limit: z.coerce.number().int().min(1).max(100).default(60),
})
export type MediaPickerQuery = z.infer<typeof mediaPickerQuerySchema>

export const mediaPickerResultSchema = z.strictObject({
  items: z.array(mediaPickerItemSchema),
  total: z.number().int().min(0),
})
export type MediaPickerResult = z.infer<typeof mediaPickerResultSchema>

export const presignUploadResultSchema = z.strictObject({
  key: uploadKeySchema,
  uploadUrl: z.url(),
  headers: z.record(z.string(), z.string()),
  grant: z.string().min(40),
  publicUrl: z.url(),
  expiresAt: z.string(),
})
export type PresignUploadResult = z.infer<typeof presignUploadResultSchema>

export const confirmUploadOutcomeSchema = z.strictObject({
  asset: mediaSchema,
  idempotent: z.boolean(),
})
export type ConfirmUploadOutcome = z.infer<typeof confirmUploadOutcomeSchema>

export const mediaUploadGrantPayloadSchema = z.strictObject({
  v: z.literal(1),
  key: uploadKeySchema,
  filename: safeMediaFilenameSchema,
  mime: z.enum(ALLOWED_UPLOAD_MIMES),
  size: z.number().int().positive().max(MAX_IMAGE_BYTES),
  kind: uploadKindSchema,
  alt: z.string().max(300),
  actorId: uuidSchema,
  exp: z.number().int().positive(),
})
export type MediaUploadGrantPayload = z.infer<
  typeof mediaUploadGrantPayloadSchema
>

// ── Admin library list query ────────────────────────────────────────────────
export const MEDIA_KIND_FILTERS = ["all", "image", "resume"] as const
export const MEDIA_TRASH_FILTERS = ["active", "trash"] as const

export const mediaListQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(6).max(48).default(12),
  kind: z.enum(MEDIA_KIND_FILTERS).default("all"),
  view: z.enum(MEDIA_TRASH_FILTERS).default("active"),
  q: z.string().trim().max(120).default(""),
})
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function positiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || !/^\d+$/.test(raw.trim())) return fallback
  const parsed = Number.parseInt(raw.trim(), 10)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback
}

export function parseMediaListSearchParams(
  params: SearchParamsInput = {}
): MediaListQuery {
  const rawKind = firstValue(params.kind)?.trim()
  const rawView = firstValue(params.view)?.trim()
  return {
    page: Math.min(10_000, positiveInt(firstValue(params.page), 1)),
    pageSize: Math.min(
      48,
      Math.max(6, positiveInt(firstValue(params.pageSize), 12))
    ),
    kind: z.enum(MEDIA_KIND_FILTERS).safeParse(rawKind).data ?? "all",
    view: z.enum(MEDIA_TRASH_FILTERS).safeParse(rawView).data ?? "active",
    q: (firstValue(params.q) ?? "").trim().slice(0, 120),
  }
}

export function formatMediaBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
