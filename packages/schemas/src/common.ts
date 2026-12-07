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

/** `http:` / `https:` absolute URL only (rejects `javascript:`, `data:`, `ftp:`). */
export const siteUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid site URL")
  .refine((value) => /^https?:\/\//i.test(value), {
    message: "Use an http:// or https:// URL",
  })

/**
 * Optimistic-concurrency token for singleton forms: `""` means "not persisted
 * yet", otherwise the exact `updatedAt` ISO timestamp loaded into the editor.
 */
export const singletonRevisionSchema = z
  .string()
  .trim()
  .max(64)
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), {
    message: "Invalid revision token. Reload and try again.",
  })

/**
 * Formats a ZodError into exact dot-path field errors (`socials.0.href`,
 * `title`) without requiring callers to depend on Zod directly.
 * `z.flattenError` collapses array-item issues onto the parent key (`socials`),
 * losing which row/field failed; walking `issues` preserves full paths and
 * keeps root-level `.refine` / `.superRefine` errors under `_form`.
 */
export function flattenFieldErrors(
  error: unknown
): Record<string, string[]> | undefined {
  if (!(error instanceof z.ZodError)) return undefined
  const out: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const rawKey = issue.path
      .map((seg) => String(seg))
      .filter(
        (seg) =>
          seg !== "" &&
          seg !== "__proto__" &&
          seg !== "constructor" &&
          seg !== "prototype"
      )
      .join(".")
    const key = issue.path.length === 0 ? "_form" : rawKey || "_form"
    ;(out[key] ??= []).push(issue.message)
  }
  return Object.keys(out).length > 0 ? out : undefined
}
