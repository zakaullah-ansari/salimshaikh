import { z } from "zod"
import {
  optionalEmailSchema,
  optionalHttpsUrlSchema,
  optionalString,
  orderSchema,
  statusSchema,
  uuidSchema,
} from "./common"

export const SOCIAL_PLATFORMS = [
  "scholar",
  "linkedin",
  "email",
  "website",
] as const
export const socialPlatformSchema = z.enum(SOCIAL_PLATFORMS)
export type SocialPlatform = z.infer<typeof socialPlatformSchema>

export const socialLinkSchema = z.strictObject({
  platform: socialPlatformSchema,
  label: z.string().trim().min(1).max(80),
  href: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => value.startsWith("https://") || value.startsWith("mailto:"),
      { message: "Use an https:// or mailto: link" }
    ),
  description: z.string().trim().max(200).optional().default(""),
})
export type SocialLinkItem = z.infer<typeof socialLinkSchema>

export const almaMaterSchema = z.strictObject({
  initials: z.string().trim().min(1).max(6),
  institution: z.string().trim().min(1).max(200),
  credential: z.string().trim().min(1).max(200),
})
export type AlmaMaterItem = z.infer<typeof almaMaterSchema>

export const affiliationMarkSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(["Institution", "Alma Mater", "Publisher", "Journal"]),
})
export type AffiliationMarkItem = z.infer<typeof affiliationMarkSchema>

export const workflowStepSchema = z.strictObject({
  step: z.string().trim().min(1).max(8),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  evidence: z.string().trim().min(1).max(240),
})
export type WorkflowStepItem = z.infer<typeof workflowStepSchema>

export const processStandardSchema = z.strictObject({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
})
export type ProcessStandardItem = z.infer<typeof processStandardSchema>

export const PROFILE_SINGLETON_KEY = "default" as const

const profileFields = {
  name: z.string().trim().min(1, "Name is required").max(120),
  title: z.string().trim().min(1, "Title / role is required").max(160),
  department: z.string().trim().max(240).default(""),
  departmentShort: z.string().trim().max(60).default(""),
  institution: z.string().trim().max(240).default(""),
  institutionShort: z.string().trim().max(60).default(""),
  affiliation: z.string().trim().max(240).default(""),
  location: z.string().trim().max(160).optional().nullable().default(null),
  statusLabel: z.string().trim().max(160).optional().nullable().default(null),
  heroLine1: z.string().trim().max(160).optional().nullable().default(null),
  heroLine2: z.string().trim().max(160).optional().nullable().default(null),
  heroSummary: z.string().trim().max(1000).optional().nullable().default(null),
  tagline: z.string().trim().max(240).default(""),
  introduction: z.string().trim().max(1000).optional().nullable().default(null),
  bio: z.string().max(50_000).default(""),
  collaborationNote: z
    .string()
    .trim()
    .max(1500)
    .optional()
    .nullable()
    .default(null),
  email: optionalEmailSchema.nullable().default(null),
  avatarMediaId: optionalString(uuidSchema).nullable().default(null),
  resumeMediaId: optionalString(uuidSchema).nullable().default(null),
  socials: z.array(socialLinkSchema).max(20).default([]),
  almaMaters: z.array(almaMaterSchema).max(20).default([]),
  affiliationStrip: z.array(affiliationMarkSchema).max(30).default([]),
  researchWorkflow: z.array(workflowStepSchema).max(12).default([]),
  processStandards: z.array(processStandardSchema).max(12).default([]),
} as const

export const profileInputSchema = z.strictObject({
  ...profileFields,
  status: statusSchema.default("PUBLISHED"),
})
export type ProfileInput = z.infer<typeof profileInputSchema>

export const profileSchema = z.strictObject({
  key: z.literal(PROFILE_SINGLETON_KEY),
  ...profileFields,
  resumeUrl: optionalHttpsUrlSchema.nullable().optional(),
  status: statusSchema,
  order: orderSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
})
export type Profile = z.infer<typeof profileSchema>
