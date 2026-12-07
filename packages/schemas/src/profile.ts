import { z } from "zod"
import {
  optionalEmailSchema,
  optionalHttpsUrlSchema,
  optionalString,
  orderSchema,
  statusSchema,
  uuidSchema,
} from "./common"
import {
  decodeFieldArray,
  formDataToObject,
  type FormFieldKind,
} from "./form-data"

export const SOCIAL_PLATFORMS = [
  "scholar",
  "linkedin",
  "email",
  "website",
] as const
export const socialPlatformSchema = z.enum(SOCIAL_PLATFORMS)
export type SocialPlatform = z.infer<typeof socialPlatformSchema>

function isSafeSocialHref(value: string): boolean {
  if (/[\s<>"'`]/.test(value)) return false
  if (value.startsWith("https://")) {
    return z.url().safeParse(value).success
  }
  if (value.startsWith("mailto:")) {
    const address = value.slice("mailto:".length).split("?")[0] ?? ""
    return z.email().safeParse(decodeURIComponentSafe(address)).success
  }
  return false
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export const socialLinkSchema = z.strictObject({
  platform: socialPlatformSchema,
  label: z.string().trim().min(1, "Label is required").max(80),
  href: z
    .string()
    .trim()
    .min(1, "Link is required")
    .max(500)
    .refine(isSafeSocialHref, {
      message: "Use a valid https:// URL or mailto: address",
    }),
  description: z.string().trim().max(200).optional().default(""),
})
export type SocialLinkItem = z.infer<typeof socialLinkSchema>

export const almaMaterSchema = z.strictObject({
  initials: z.string().trim().min(1, "Initials are required").max(6),
  institution: z.string().trim().min(1, "Institution is required").max(200),
  credential: z.string().trim().min(1, "Credential is required").max(200),
})
export type AlmaMaterItem = z.infer<typeof almaMaterSchema>

export const AFFILIATION_KINDS = [
  "Institution",
  "Alma Mater",
  "Publisher",
  "Journal",
] as const
export const affiliationKindSchema = z.enum(AFFILIATION_KINDS)
export type AffiliationKind = z.infer<typeof affiliationKindSchema>

export const affiliationMarkSchema = z.strictObject({
  name: z.string().trim().min(1, "Name is required").max(120),
  kind: affiliationKindSchema,
})
export type AffiliationMarkItem = z.infer<typeof affiliationMarkSchema>

export const workflowStepSchema = z.strictObject({
  step: z.string().trim().min(1, "Step number is required").max(8),
  title: z.string().trim().min(1, "Step title is required").max(160),
  description: z.string().trim().min(1, "Description is required").max(1000),
  evidence: z.string().trim().min(1, "Evidence is required").max(240),
})
export type WorkflowStepItem = z.infer<typeof workflowStepSchema>

export const processStandardSchema = z.strictObject({
  title: z.string().trim().min(1, "Title is required").max(160),
  description: z.string().trim().min(1, "Description is required").max(1000),
})
export type ProcessStandardItem = z.infer<typeof processStandardSchema>

export const PROFILE_SINGLETON_KEY = "default" as const

export const PROFILE_ARRAY_LIMITS = {
  socials: 20,
  almaMaters: 20,
  affiliationStrip: 30,
  researchWorkflow: 12,
  processStandards: 12,
} as const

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
  socials: z
    .array(socialLinkSchema)
    .max(PROFILE_ARRAY_LIMITS.socials)
    .default([]),
  almaMaters: z
    .array(almaMaterSchema)
    .max(PROFILE_ARRAY_LIMITS.almaMaters)
    .default([]),
  affiliationStrip: z
    .array(affiliationMarkSchema)
    .max(PROFILE_ARRAY_LIMITS.affiliationStrip)
    .default([]),
  researchWorkflow: z
    .array(workflowStepSchema)
    .max(PROFILE_ARRAY_LIMITS.researchWorkflow)
    .default([]),
  processStandards: z
    .array(processStandardSchema)
    .max(PROFILE_ARRAY_LIMITS.processStandards)
    .default([]),
} as const

export const profileInputSchema = z.strictObject({
  ...profileFields,
  status: statusSchema.default("PUBLISHED"),
})
export type ProfileInput = z.infer<typeof profileInputSchema>

const PROFILE_SCALAR_SPEC = {
  name: "string",
  title: "string",
  department: "string",
  departmentShort: "string",
  institution: "string",
  institutionShort: "string",
  affiliation: "string",
  location: "string",
  statusLabel: "string",
  heroLine1: "string",
  heroLine2: "string",
  heroSummary: "string",
  tagline: "string",
  introduction: "string",
  bio: "string",
  collaborationNote: "string",
  email: "string",
  avatarMediaId: "string",
  resumeMediaId: "string",
  status: "string",
} as const satisfies Record<string, FormFieldKind>

export const SOCIAL_FORM_SPEC = {
  platform: "string",
  label: "string",
  href: "string",
  description: "string",
} as const satisfies Record<keyof SocialLinkItem, FormFieldKind>

export const ALMA_MATER_FORM_SPEC = {
  initials: "string",
  institution: "string",
  credential: "string",
} as const satisfies Record<keyof AlmaMaterItem, FormFieldKind>

export const AFFILIATION_FORM_SPEC = {
  name: "string",
  kind: "string",
} as const satisfies Record<keyof AffiliationMarkItem, FormFieldKind>

export const WORKFLOW_FORM_SPEC = {
  step: "string",
  title: "string",
  description: "string",
  evidence: "string",
} as const satisfies Record<keyof WorkflowStepItem, FormFieldKind>

export const STANDARD_FORM_SPEC = {
  title: "string",
  description: "string",
} as const satisfies Record<keyof ProcessStandardItem, FormFieldKind>

export const PROFILE_FORM_SPEC = {
  ...PROFILE_SCALAR_SPEC,
  socials: SOCIAL_FORM_SPEC,
  almaMaters: ALMA_MATER_FORM_SPEC,
  affiliationStrip: AFFILIATION_FORM_SPEC,
  researchWorkflow: WORKFLOW_FORM_SPEC,
  processStandards: STANDARD_FORM_SPEC,
} as const

export function decodeProfileForm(formData: FormData): Record<string, unknown> {
  return {
    ...formDataToObject(formData, PROFILE_SCALAR_SPEC),
    socials: decodeFieldArray(
      formData,
      "socials",
      SOCIAL_FORM_SPEC,
      PROFILE_ARRAY_LIMITS.socials
    ),
    almaMaters: decodeFieldArray(
      formData,
      "almaMaters",
      ALMA_MATER_FORM_SPEC,
      PROFILE_ARRAY_LIMITS.almaMaters
    ),
    affiliationStrip: decodeFieldArray(
      formData,
      "affiliationStrip",
      AFFILIATION_FORM_SPEC,
      PROFILE_ARRAY_LIMITS.affiliationStrip
    ),
    researchWorkflow: decodeFieldArray(
      formData,
      "researchWorkflow",
      WORKFLOW_FORM_SPEC,
      PROFILE_ARRAY_LIMITS.researchWorkflow
    ),
    processStandards: decodeFieldArray(
      formData,
      "processStandards",
      STANDARD_FORM_SPEC,
      PROFILE_ARRAY_LIMITS.processStandards
    ),
  }
}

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

/**
 * Verified initial content mirrored from `apps/web/data/profile.ts` (AIKTC staff
 * brief / Scholar summary). Used to prefill a not-yet-persisted singleton;
 * no emails, profile IDs, or metrics are invented. Paragraphs in `bio` are
 * separated by a blank line.
 */
export const DEFAULT_PROFILE_INPUT: ProfileInput = {
  name: "Dr. Salim G. Shaikh",
  title: "Associate Professor & Head of Department",
  department:
    "Computer Science & Engineering (Artificial Intelligence & Machine Learning)",
  departmentShort: "CSE (AIML)",
  institution: "Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC)",
  institutionShort: "AIKTC",
  affiliation:
    "Department of Computer Science & Engineering (AIML), AIKTC, New Panvel",
  location: "New Panvel, Maharashtra, India",
  statusLabel: "Associate Professor & HoD · CSE (AIML), AIKTC",
  heroLine1: "Advancing Machine Learning",
  heroLine2: "for Predictive Healthcare.",
  heroSummary:
    "Ph.D. in Computer Science & Engineering from Amity University, Jaipur (2024), researching optimized ensemble classifiers and recommender systems for dengue fever prediction and healthcare decision support.",
  tagline: "Machine Learning for Healthcare & Vector-Borne Disease Prediction",
  introduction:
    "Computer Science researcher and academic leader working on machine learning recommender systems for vector-borne disease prediction, with a particular focus on dengue fever.",
  bio: [
    "Dr. Salim G. Shaikh is an Associate Professor and Head of the Computer Science & Engineering (Artificial Intelligence & Machine Learning) Department at Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC), New Panvel.",
    "He was awarded his Ph.D. in Computer Science & Engineering from Amity University, Jaipur on 16th May 2024. His doctoral research designed a machine learning recommender system for vector-borne disease, culminating in work on optimized ensemble classifiers for dengue fever prediction and recommendation published in Elsevier's Biomedical Signal Processing and Control.",
    "His broader research spans healthcare recommender systems, wireless communication, rainfall forecasting, and wearable health monitoring. Alongside departmental leadership, he teaches foundational and advanced computer science subjects across data structures, operating systems, networks, information retrieval, and programming.",
  ].join("\n\n"),
  collaborationNote:
    "Open to conversations with academic peers, prospective researchers, and industry collaborators around applied machine learning in healthcare, recommender systems, and intelligent prediction models.",
  email: null,
  avatarMediaId: null,
  resumeMediaId: null,
  socials: [
    {
      platform: "scholar",
      label: "Google Scholar",
      href: "https://scholar.google.com/scholar?q=%22Salim+G.+Shaikh%22+dengue+recommender",
      description: "Publications, citations & research record",
    },
    {
      platform: "linkedin",
      label: "LinkedIn",
      href: "https://www.linkedin.com/search/results/people/?keywords=Salim%20G.%20Shaikh%20AIKTC",
      description: "Academic leadership & professional network",
    },
  ],
  almaMaters: [
    {
      initials: "AU",
      institution: "Amity University, Jaipur",
      credential: "Ph.D. CSE · 2024",
    },
    {
      initials: "SP",
      institution: "Savitribai Phule Pune University",
      credential: "M.E. Computer Engg · 2013",
    },
    {
      initials: "BA",
      institution: "Dr. B. A. Marathwada University",
      credential: "B.E. IT · 2007",
    },
  ],
  affiliationStrip: [
    { name: "AIKTC", kind: "Institution" },
    { name: "Amity University, Jaipur", kind: "Alma Mater" },
    { name: "Savitribai Phule Pune University", kind: "Alma Mater" },
    { name: "Dr. B. A. Marathwada University", kind: "Alma Mater" },
    { name: "Elsevier", kind: "Publisher" },
    { name: "Springer", kind: "Publisher" },
    { name: "IJCET", kind: "Journal" },
  ],
  researchWorkflow: [
    {
      step: "01",
      title: "Systematic Literature & Model Review",
      description:
        "Surveying classification and recommendation models for dengue disease and machine learning techniques for healthcare analysis.",
      evidence: "Springer ISS & TIES Reviews · 2022",
    },
    {
      step: "02",
      title: "Vector-Borne Disease Problem Design",
      description:
        "Formulating machine learning recommender system design for vector-borne disease prediction and decision support.",
      evidence: "Doctoral Thesis · Amity University, Jaipur",
    },
    {
      step: "03",
      title: "Optimized Ensemble Classification",
      description:
        "Developing an optimized ensemble classifier for dengue fever prediction paired with a recommendation system.",
      evidence: "Elsevier Biomedical Signal Processing and Control · 2023",
    },
    {
      step: "04",
      title: "Peer Review & Academic Leadership",
      description:
        "Disseminating findings through peer-reviewed venues while leading CSE (AIML) and teaching core computer science at AIKTC.",
      evidence: "Ph.D. Awarded 16 May 2024 · HoD, AIKTC",
    },
  ],
  processStandards: [
    {
      title: "Peer-Reviewed Publication Venues",
      description:
        "Research published in Biomedical Signal Processing and Control (Elsevier), Intelligent Sustainable Systems (Springer), TIES, and IJCET.",
    },
    {
      title: "Application-Driven ML Research",
      description:
        "Focused on dengue fever prediction, healthcare recommender systems, and wearable health monitoring.",
    },
    {
      title: "Departmental AIML Leadership",
      description:
        "Head of CSE (Artificial Intelligence & Machine Learning) at AIKTC, New Panvel.",
    },
    {
      title: "Strong Computing Fundamentals",
      description:
        "Classroom teaching across data structures, operating systems, networks, information retrieval, and programming.",
    },
  ],
  status: "PUBLISHED",
}

/** Fresh deep copy so callers can safely mutate draft arrays in React state. */
export function createDefaultProfileInput(): ProfileInput {
  return structuredClone(DEFAULT_PROFILE_INPUT)
}
