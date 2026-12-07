import { z } from "zod"
import {
  optionalString,
  orderSchema,
  siteUrlSchema,
  statusSchema,
  uuidSchema,
} from "./common"
import { formDataToObject, type FormFieldKind } from "./form-data"

export const SETTINGS_SINGLETON_KEY = "default" as const

/** Conservative measurement/tag ID charset (e.g. `G-XXXX`, `GTM-XXXX`, Umami UUID). */
export const analyticsIdSchema = optionalString(
  z
    .string()
    .trim()
    .max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, {
      message: "Use only letters, numbers, hyphens, and underscores",
    })
)

const settingsFields = {
  seoTitle: z.string().trim().min(1, "SEO title is required").max(120),
  seoDescription: z
    .string()
    .trim()
    .min(1, "SEO description is required")
    .max(320),
  ogImageMediaId: optionalString(uuidSchema).nullable().default(null),
  siteUrl: siteUrlSchema,
  analyticsId: analyticsIdSchema.nullable().default(null),
} as const

export const settingsInputSchema = z.strictObject(settingsFields)
export type SettingsInput = z.infer<typeof settingsInputSchema>

export const SETTINGS_FORM_SPEC = {
  seoTitle: "string",
  seoDescription: "string",
  ogImageMediaId: "string",
  siteUrl: "string",
  analyticsId: "string",
} as const satisfies Record<keyof SettingsInput, FormFieldKind>

export function decodeSettingsForm(
  formData: FormData
): Record<string, unknown> {
  return formDataToObject(formData, SETTINGS_FORM_SPEC)
}

export const settingsSchema = z.strictObject({
  key: z.literal(SETTINGS_SINGLETON_KEY),
  ...settingsFields,
  status: statusSchema,
  order: orderSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
})
export type Settings = z.infer<typeof settingsSchema>

/** Verified default search metadata for a not-yet-persisted singleton. */
export function createDefaultSettingsInput(siteUrl: string): SettingsInput {
  return {
    seoTitle:
      "Dr. Salim G. Shaikh — Associate Professor & HoD, CSE (AIML) @ AIKTC",
    seoDescription:
      "Academic portfolio of Dr. Salim G. Shaikh, Associate Professor & Head of Department of CSE (AIML) at Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC), New Panvel. Research in Machine Learning for Healthcare & Vector-Borne Disease Prediction.",
    ogImageMediaId: null,
    siteUrl,
    analyticsId: null,
  }
}
