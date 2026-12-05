import { z } from "zod"
import {
  optionalHttpsUrlSchema,
  optionalString,
  orderSchema,
  publicationTypeSchema,
  statusSchema,
  teachingLevelSchema,
  uuidSchema,
} from "./common"
import { formDataToObject, type FormFieldKind } from "./form-data"

export const WORDS_PER_MINUTE = 200

/** Reading time in minutes: max(1, ceil(words / 200)). */
export function readingTimeFromContent(content: string): number {
  const plain = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#>*_`~\[\]()!-]/g, " ")
  const words = plain.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(160)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers, and single hyphens"
  )

const stringList = (max: number) =>
  z.array(z.string().trim().min(1).max(160)).max(max).default([])

const optionalDateInput = z
  .preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.coerce.date().optional()
  )
  .nullable()
  .default(null)
const optionalText = (max: number) =>
  optionalString(z.string().trim().max(max)).nullable().default(null)
const optionalUrl = optionalHttpsUrlSchema.nullable().default(null)

const rowMeta = {
  id: uuidSchema,
  status: statusSchema,
  order: orderSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
} as const

const rowDate = z.date().nullable()

// ── Publication ──────────────────────────────────────────────────────────────
const publicationFields = {
  slug: slugSchema,
  title: z.string().trim().min(1, "Title is required").max(400),
  venue: z.string().trim().min(1, "Venue is required").max(300),
  publisher: optionalText(200),
  type: publicationTypeSchema.default("JOURNAL"),
  year: z.coerce.number().int().min(1900).max(2100),
  authors: stringList(50),
  topics: stringList(20),
  abstract: optionalText(10_000),
  doi: optionalText(200),
  url: optionalUrl,
  scholarUrl: optionalUrl,
  isReview: z.boolean().default(false),
  publishedAt: optionalDateInput,
} as const

export const publicationInputSchema = z.strictObject({
  ...publicationFields,
  status: statusSchema.default("DRAFT"),
})
export type PublicationInput = z.infer<typeof publicationInputSchema>

export const PUBLICATION_FORM_SPEC = {
  slug: "string",
  title: "string",
  venue: "string",
  publisher: "string",
  type: "string",
  year: "number",
  authors: "lines",
  topics: "csv",
  abstract: "string",
  doi: "string",
  url: "string",
  scholarUrl: "string",
  isReview: "boolean",
  publishedAt: "string",
  status: "string",
} as const satisfies Record<keyof PublicationInput, FormFieldKind>

export function decodePublicationForm(
  formData: FormData
): Record<string, unknown> {
  return formDataToObject(formData, PUBLICATION_FORM_SPEC)
}

export const publicationSchema = z.strictObject({
  ...rowMeta,
  ...publicationFields,
  publishedAt: rowDate,
})
export type Publication = z.infer<typeof publicationSchema>

// ── Specialization (research area) ───────────────────────────────────────────
export const RESEARCH_ICONS = [
  "brain",
  "heart-pulse",
  "shield-check",
  "radio",
  "cloud-rain",
  "watch",
] as const
export const RESEARCH_VISUALS = [
  "pipeline",
  "flow",
  "ensemble",
  "network",
  "forecast",
  "wearable",
] as const

const specializationFields = {
  slug: slugSchema,
  eyebrow: z.string().trim().max(120).default(""),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).default(""),
  icon: z.enum(RESEARCH_ICONS).default("brain"),
  visual: z.enum(RESEARCH_VISUALS).default("pipeline"),
  tags: stringList(12),
  wide: z.boolean().default(false),
  flagship: z.boolean().default(false),
} as const

export const specializationInputSchema = z.strictObject({
  ...specializationFields,
  status: statusSchema.default("DRAFT"),
})
export type SpecializationInput = z.infer<typeof specializationInputSchema>

export const specializationSchema = z.strictObject({
  ...rowMeta,
  ...specializationFields,
})
export type Specialization = z.infer<typeof specializationSchema>

// ── Article ──────────────────────────────────────────────────────────────────
const articleFields = {
  slug: slugSchema,
  title: z.string().trim().min(1, "Title is required").max(240),
  summary: z.string().trim().max(1000).default(""),
  content: z.string().max(200_000).default(""),
  tags: stringList(20),
  url: optionalUrl,
  coverMediaId: uuidSchema.optional().nullable().default(null),
  publishedAt: optionalDateInput,
} as const

export const articleInputSchema = z.strictObject({
  ...articleFields,
  status: statusSchema.default("DRAFT"),
})
export type ArticleInput = z.infer<typeof articleInputSchema>

export const articleSchema = z.strictObject({
  ...rowMeta,
  ...articleFields,
  publishedAt: rowDate,
})
export type Article = z.infer<typeof articleSchema>

// ── Achievement ──────────────────────────────────────────────────────────────
const achievementFields = {
  title: z.string().trim().min(1, "Title is required").max(240),
  issuer: z.string().trim().max(200).default(""),
  description: z.string().trim().max(3000).default(""),
  achievedOn: optionalDateInput,
  url: optionalUrl,
} as const

export const achievementInputSchema = z.strictObject({
  ...achievementFields,
  status: statusSchema.default("DRAFT"),
})
export type AchievementInput = z.infer<typeof achievementInputSchema>

export const achievementSchema = z.strictObject({
  ...rowMeta,
  ...achievementFields,
  achievedOn: rowDate,
})
export type Achievement = z.infer<typeof achievementSchema>

// ── Blog ─────────────────────────────────────────────────────────────────────
const blogFields = {
  slug: slugSchema,
  title: z.string().trim().min(1, "Title is required").max(240),
  excerpt: z.string().trim().max(600).default(""),
  content: z.string().max(200_000).default(""),
  tags: stringList(20),
  coverMediaId: uuidSchema.optional().nullable().default(null),
  publishedAt: optionalDateInput,
} as const

export const blogInputSchema = z.strictObject({
  ...blogFields,
  status: statusSchema.default("DRAFT"),
})
export type BlogInput = z.infer<typeof blogInputSchema>

export const blogSchema = z.strictObject({
  ...rowMeta,
  ...blogFields,
  readingTime: z.number().int().min(1),
  publishedAt: rowDate,
})
export type Blog = z.infer<typeof blogSchema>

// ── Certification ────────────────────────────────────────────────────────────
const certificationFields = {
  title: z.string().trim().min(1, "Title is required").max(240),
  issuer: z.string().trim().min(1, "Issuer is required").max(200),
  description: optionalText(2000),
  issuedOn: optionalDateInput,
  expiresOn: optionalDateInput,
  credentialId: optionalText(200),
  credentialUrl: optionalUrl,
  mediaId: uuidSchema.optional().nullable().default(null),
} as const

export const certificationInputSchema = z
  .strictObject({
    ...certificationFields,
    status: statusSchema.default("DRAFT"),
  })
  .refine(
    (value) =>
      !value.issuedOn ||
      !value.expiresOn ||
      value.expiresOn.getTime() >= value.issuedOn.getTime(),
    {
      path: ["expiresOn"],
      message: "Expiry date cannot be before the issue date",
    }
  )
export type CertificationInput = z.infer<typeof certificationInputSchema>

export const certificationSchema = z.strictObject({
  ...rowMeta,
  ...certificationFields,
  issuedOn: rowDate,
  expiresOn: rowDate,
})
export type Certification = z.infer<typeof certificationSchema>

// ── Teaching ─────────────────────────────────────────────────────────────────
const teachingFields = {
  title: z.string().trim().min(1, "Course title is required").max(240),
  category: z.string().trim().max(120).default(""),
  level: teachingLevelSchema.default("UG"),
  institution: optionalText(240),
  description: optionalText(3000),
} as const

export const teachingInputSchema = z.strictObject({
  ...teachingFields,
  status: statusSchema.default("DRAFT"),
})
export type TeachingInput = z.infer<typeof teachingInputSchema>

export const teachingSchema = z.strictObject({
  ...rowMeta,
  ...teachingFields,
})
export type Teaching = z.infer<typeof teachingSchema>

// ── Education ────────────────────────────────────────────────────────────────
const educationFields = {
  degree: z.string().trim().min(1, "Degree is required").max(200),
  field: z.string().trim().max(240).default(""),
  institution: z.string().trim().min(1, "Institution is required").max(240),
  year: z.string().trim().min(1, "Year is required").max(40),
  awardedOn: optionalText(80),
  thesis: optionalText(500),
  isDoctorate: z.boolean().default(false),
} as const

export const educationInputSchema = z.strictObject({
  ...educationFields,
  status: statusSchema.default("DRAFT"),
})
export type EducationInput = z.infer<typeof educationInputSchema>

export const educationSchema = z.strictObject({
  ...rowMeta,
  ...educationFields,
})
export type Education = z.infer<typeof educationSchema>

// ── Experience ───────────────────────────────────────────────────────────────
const experienceFields = {
  role: z.string().trim().min(1, "Role is required").max(200),
  organization: z.string().trim().min(1, "Organization is required").max(240),
  department: optionalText(200),
  location: optionalText(160),
  employmentType: optionalText(80),
  startDate: z.coerce.date(),
  endDate: optionalDateInput,
  isCurrent: z.boolean().default(false),
  description: z.string().trim().max(5000).default(""),
  highlights: stringList(15),
} as const

export const experienceInputSchema = z
  .strictObject({
    ...experienceFields,
    status: statusSchema.default("DRAFT"),
  })
  .refine((value) => !value.isCurrent || value.endDate === null, {
    path: ["endDate"],
    message: "Current roles cannot have an end date",
  })
  .refine(
    (value) =>
      !value.endDate || value.endDate.getTime() >= value.startDate.getTime(),
    {
      path: ["endDate"],
      message: "End date cannot be before the start date",
    }
  )
export type ExperienceInput = z.infer<typeof experienceInputSchema>

export const experienceSchema = z.strictObject({
  ...rowMeta,
  ...experienceFields,
  startDate: z.date(),
  endDate: rowDate,
})
export type Experience = z.infer<typeof experienceSchema>

// ── FAQ ──────────────────────────────────────────────────────────────────────
const faqFields = {
  question: z.string().trim().min(1, "Question is required").max(300),
  answer: z.string().trim().min(1, "Answer is required").max(5000),
} as const

export const faqInputSchema = z.strictObject({
  ...faqFields,
  status: statusSchema.default("DRAFT"),
})
export type FaqInput = z.infer<typeof faqInputSchema>

export const faqSchema = z.strictObject({
  ...rowMeta,
  ...faqFields,
})
export type Faq = z.infer<typeof faqSchema>
