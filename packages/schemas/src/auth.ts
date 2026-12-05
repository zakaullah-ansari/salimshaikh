import { z } from "zod"
import { adminRoleSchema, auditActionSchema, uuidSchema } from "./common"

export const loginInputSchema = z.strictObject({
  email: z.email("Enter a valid email address").trim().toLowerCase().max(254),
  password: z.string().min(1, "Password is required").max(128),
  next: z
    .string()
    .refine((value) => value.startsWith("/admin") && !value.startsWith("//"), {
      message: "Invalid redirect path",
    })
    .optional(),
})
export type LoginInput = z.infer<typeof loginInputSchema>

export const adminPublicSchema = z.strictObject({
  id: uuidSchema,
  email: z.email(),
  name: z.string().min(1).max(120),
  role: adminRoleSchema,
  lastLoginAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})
export type AdminPublic = z.infer<typeof adminPublicSchema>

export const sessionRecordSchema = z.strictObject({
  id: uuidSchema,
  adminId: uuidSchema,
  expiresAt: z.date(),
  idleExpiresAt: z.date(),
  rotatedFromId: uuidSchema.nullable(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.date(),
})
export type SessionRecord = z.infer<typeof sessionRecordSchema>

export const requestContextSchema = z.strictObject({
  ip: z.string().max(64).nullable().default(null),
  userAgent: z.string().max(512).nullable().default(null),
  correlationId: uuidSchema,
})
export type RequestContext = z.infer<typeof requestContextSchema>

export const auditDiffSchema = z.strictObject({
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
})
export type AuditDiff = z.infer<typeof auditDiffSchema>

export const auditWriteSchema = z.strictObject({
  actorId: uuidSchema.nullable(),
  actorEmail: z.email().nullable(),
  action: auditActionSchema,
  entity: z.string().trim().min(1).max(80),
  entityId: z.string().max(120).nullable().default(null),
  diff: auditDiffSchema.nullable().default(null),
  correlationId: uuidSchema,
  ip: z.string().max(64).nullable().default(null),
  userAgent: z.string().max(512).nullable().default(null),
})
export type AuditWriteInput = z.input<typeof auditWriteSchema>

export const auditLogSchema = z.strictObject({
  id: uuidSchema,
  actorId: uuidSchema.nullable(),
  actorEmail: z.email().nullable().optional(),
  action: auditActionSchema,
  entity: z.string().min(1).max(80),
  entityId: z.string().max(120).nullable(),
  diff: auditDiffSchema.nullable(),
  correlationId: uuidSchema,
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.date(),
})
export type AuditLogEntry = z.infer<typeof auditLogSchema>

export const auditFilterSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(50),
  actorId: uuidSchema.optional(),
  entity: z.string().trim().max(80).optional(),
  action: auditActionSchema.optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
})
export type AuditFilter = z.infer<typeof auditFilterSchema>
