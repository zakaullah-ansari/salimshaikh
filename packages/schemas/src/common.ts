import { z } from "zod"

export const STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const
export const statusSchema = z.enum(STATUSES)
export type Status = z.infer<typeof statusSchema>

export const PUBLICATION_TYPES = [
  "JOURNAL",
  "CONFERENCE",
  "BOOK_CHAPTER",
] as const
export const publicationTypeSchema = z.enum(PUBLICATION_TYPES)
export type PublicationType = z.infer<typeof publicationTypeSchema>

export const TEACHING_LEVELS = ["UG", "PG"] as const
export const teachingLevelSchema = z.enum(TEACHING_LEVELS)
export type TeachingLevel = z.infer<typeof teachingLevelSchema>

export const ADMIN_ROLES = ["ADMIN"] as const
export const adminRoleSchema = z.enum(ADMIN_ROLES)
export type AdminRole = z.infer<typeof adminRoleSchema>

export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "PUBLISH",
  "ARCHIVE",
  "RESTORE",
  "REORDER",
  "UPLOAD",
  "LOGIN",
  "LOGIN_FAILED",
  "LOGOUT",
] as const
export const auditActionSchema = z.enum(AUDIT_ACTIONS)
export type AuditAction = z.infer<typeof auditActionSchema>

export const uuidSchema = z.uuid()
export const orderSchema = z.number().int().min(0).default(0)

/** HTTPS-only URL for public content links (rejects javascript:/data: schemes). */
export const httpsUrlSchema = z
  .url("Enter a valid https:// URL")
  .refine((value) => value.startsWith("https://"), {
    message: "Use a valid https:// URL",
  })

/** Converts empty form strings to undefined before optional validation. */
export function optionalString<S extends z.ZodType<string>>(schema: S) {
  return z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    schema.optional()
  )
}

export const optionalHttpsUrlSchema = optionalString(httpsUrlSchema)
export const optionalEmailSchema = optionalString(
  z.email("Enter a valid email address").max(254)
)

export const actorSchema = z.strictObject({
  id: uuidSchema,
  email: z.email(),
  role: adminRoleSchema,
})
export type Actor = z.infer<typeof actorSchema>

export const sortDirectionSchema = z.enum(["asc", "desc"]).default("desc")
export type SortDirection = z.infer<typeof sortDirectionSchema>

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(50).default(20),
  search: z.string().trim().max(200).optional().default(""),
  status: statusSchema.optional(),
  sortDir: sortDirectionSchema,
})
export type ListQuery = z.infer<typeof listQuerySchema>

export const paginatedSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.strictObject({
    items: z.array(itemSchema),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    totalPages: z.number().int().min(0),
  })

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false
      error: string
      correlationId: string
      fieldErrors?: Record<string, string[]>
    }

export const reorderItemSchema = z.strictObject({
  id: uuidSchema,
  order: z.number().int().min(0),
})
export const reorderInputSchema = z.strictObject({
  items: z.array(reorderItemSchema).min(1).max(500),
})
export type ReorderInput = z.infer<typeof reorderInputSchema>

export const bulkIdsInputSchema = z.strictObject({
  ids: z.array(uuidSchema).min(1).max(100),
})
export type BulkIdsInput = z.infer<typeof bulkIdsInputSchema>

/** Formats a ZodError into UI field errors without requiring a direct zod dep. */
export function flattenFieldErrors(
  error: unknown
): Record<string, string[]> | undefined {
  if (!(error instanceof z.ZodError)) return undefined
  const flattened = z.flattenError(error)
  const entries = Object.entries(flattened.fieldErrors).filter(
    (entry): entry is [string, string[]] =>
      Array.isArray(entry[1]) && entry[1].length > 0
  )
  if (entries.length === 0 && flattened.formErrors.length > 0) {
    return { _form: flattened.formErrors }
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}
