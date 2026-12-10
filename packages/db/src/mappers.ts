import {
  achievementSchema,
  adminPublicSchema,
  almaMaterSchema,
  affiliationMarkSchema,
  articleSchema,
  auditLogSchema,
  blogSchema,
  certificationSchema,
  educationSchema,
  experienceSchema,
  faqSchema,
  mediaSchema,
  normalizeAuditDiff,
  processStandardSchema,
  profileSchema,
  publicationSchema,
  sessionRecordSchema,
  settingsSchema,
  socialLinkSchema,
  specializationSchema,
  teachingSchema,
  workflowStepSchema,
  type Achievement,
  type AdminPublic,
  type Article,
  type AuditLogEntry,
  type Blog,
  type Certification,
  type Education,
  type Experience,
  type Faq,
  type MediaAsset,
  type Profile,
  type Publication,
  type SessionRecord,
  type Settings,
  type Specialization,
  type Teaching,
} from "@workspace/schemas"
import type {
  Achievement as PrismaAchievementRow,
  Admin as PrismaAdminRow,
  Article as PrismaArticleRow,
  AuditLog as PrismaAuditLogRow,
  Blog as PrismaBlogRow,
  Certification as PrismaCertificationRow,
  Education as PrismaEducationRow,
  Experience as PrismaExperienceRow,
  Faq as PrismaFaqRow,
  Media as PrismaMediaRow,
  Profile as PrismaProfileRow,
  Publication as PrismaPublicationRow,
  Session as PrismaSessionRow,
  Settings as PrismaSettingsRow,
  Specialization as PrismaSpecializationRow,
  Teaching as PrismaTeachingRow,
} from "./generated/prisma/client"

/**
 * Explicit Prisma-row → domain mappers.
 * JSONB columns are validated item-by-item: valid entries are preserved and
 * malformed entries from legacy/manual edits are dropped rather than crashing
 * the public site. Writes always go through strict input schemas beforehand.
 */
interface SafeParser<T> {
  safeParse(
    value: unknown
  ): { success: true; data: T } | { success: false; error: unknown }
}

function parseJsonArray<T>(value: unknown, itemSchema: SafeParser<T>): T[] {
  if (!Array.isArray(value)) return []
  const result: T[] = []
  for (const item of value) {
    const parsed = itemSchema.safeParse(item)
    if (parsed.success) result.push(parsed.data)
  }
  return result
}

export function toProfile(row: PrismaProfileRow): Profile {
  return profileSchema.parse({
    key: "default",
    name: row.name,
    title: row.title,
    department: row.department,
    departmentShort: row.departmentShort,
    institution: row.institution,
    institutionShort: row.institutionShort,
    affiliation: row.affiliation,
    location: row.location,
    statusLabel: row.statusLabel,
    heroLine1: row.heroLine1,
    heroLine2: row.heroLine2,
    heroSummary: row.heroSummary,
    tagline: row.tagline,
    introduction: row.introduction,
    bio: row.bio,
    collaborationNote: row.collaborationNote,
    email: row.email,
    avatarMediaId: row.avatarMediaId,
    resumeMediaId: row.resumeMediaId,
    socials: parseJsonArray(row.socials, socialLinkSchema),
    almaMaters: parseJsonArray(row.almaMaters, almaMaterSchema),
    affiliationStrip: parseJsonArray(
      row.affiliationStrip,
      affiliationMarkSchema
    ),
    researchWorkflow: parseJsonArray(row.researchWorkflow, workflowStepSchema),
    processStandards: parseJsonArray(
      row.processStandards,
      processStandardSchema
    ),
    status: row.status,
    order: row.order,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  })
}

export function toMedia(row: PrismaMediaRow): MediaAsset {
  return mediaSchema.parse({
    id: row.id,
    filename: row.filename,
    key: row.key,
    mime: row.mime,
    size: row.size,
    url: row.url,
    width: row.width,
    height: row.height,
    alt: row.alt,
    checksum: row.checksum,
    uploadedById: row.uploadedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  })
}

/** Never exposes `passwordHash`. */
export function toAdminPublic(row: PrismaAdminRow): AdminPublic {
  return adminPublicSchema.parse({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  })
}

export function toSessionRecord(row: PrismaSessionRow): SessionRecord {
  return sessionRecordSchema.parse({
    id: row.id,
    adminId: row.adminId,
    expiresAt: row.expiresAt,
    idleExpiresAt: row.idleExpiresAt,
    rotatedFromId: row.rotatedFromId,
    ip: row.ip,
    userAgent: row.userAgent,
    createdAt: row.createdAt,
  })
}

export function toAuditLogEntry(row: PrismaAuditLogRow): AuditLogEntry {
  return auditLogSchema.parse({
    id: row.id,
    actorId: row.actorId,
    actorEmail: row.actorEmail,
    action: row.action,
    entity: row.entity,
    entityId: row.entityId,
    diff: normalizeAuditDiff(row.diff),
    correlationId: row.correlationId,
    ip: row.ip,
    userAgent: row.userAgent,
    createdAt: row.createdAt,
  })
}

export function toSettings(row: PrismaSettingsRow): Settings {
  return settingsSchema.parse({ ...row, key: "default" })
}

export function toPublication(row: PrismaPublicationRow): Publication {
  return publicationSchema.parse({ ...row })
}

export function toSpecialization(row: PrismaSpecializationRow): Specialization {
  return specializationSchema.parse({ ...row })
}

export function toArticle(row: PrismaArticleRow): Article {
  return articleSchema.parse({ ...row })
}

export function toAchievement(row: PrismaAchievementRow): Achievement {
  return achievementSchema.parse({ ...row })
}

export function toBlog(row: PrismaBlogRow): Blog {
  return blogSchema.parse({ ...row })
}

export function toCertification(row: PrismaCertificationRow): Certification {
  return certificationSchema.parse({ ...row })
}

export function toTeaching(row: PrismaTeachingRow): Teaching {
  return teachingSchema.parse({ ...row })
}

export function toEducation(row: PrismaEducationRow): Education {
  return educationSchema.parse({ ...row })
}

export function toExperience(row: PrismaExperienceRow): Experience {
  return experienceSchema.parse({ ...row })
}

export function toFaq(row: PrismaFaqRow): Faq {
  return faqSchema.parse({ ...row })
}
