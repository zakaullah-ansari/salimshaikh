import { z } from "zod"
import { uuidSchema } from "./common"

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

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB (locked)
export const MAX_PDF_BYTES = 5 * 1024 * 1024 // 5 MB cap kept uniform

const extensionPattern = /\.(jpe?g|png|webp|avif|pdf)$/i

export const uploadKindSchema = z.enum(["image", "resume"]).default("image")
export type UploadKind = z.infer<typeof uploadKindSchema>

export const presignUploadInputSchema = z
  .strictObject({
    filename: z
      .string()
      .trim()
      .min(1, "Filename is required")
      .max(180, "Filename is too long")
      .refine((name) => !/[\\/]/.test(name) && !name.startsWith("."), {
        message: "Invalid filename",
      })
      .refine((name) => extensionPattern.test(name), {
        message: "Use a JPG, PNG, WebP, AVIF, or PDF file",
      }),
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

export const confirmUploadInputSchema = z.strictObject({
  key: uploadKeySchema,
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

export const updateMediaInputSchema = z.strictObject({
  id: uuidSchema,
  alt: z.string().trim().min(1, "Alt text is required").max(300),
  filename: z.string().trim().min(1).max(180),
})
export type UpdateMediaInput = z.infer<typeof updateMediaInputSchema>
