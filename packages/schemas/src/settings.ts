import { z } from "zod"
import { optionalString, orderSchema, statusSchema, uuidSchema } from "./common"

export const SETTINGS_SINGLETON_KEY = "default" as const

const settingsFields = {
  seoTitle: z.string().trim().min(1, "SEO title is required").max(120),
  seoDescription: z
    .string()
    .trim()
    .min(1, "SEO description is required")
    .max(320),
  ogImageMediaId: optionalString(uuidSchema).nullable().default(null),
  siteUrl: z.url("Enter a valid site URL"),
  analyticsId: optionalString(z.string().trim().max(80))
    .nullable()
    .default(null),
} as const

export const settingsInputSchema = z.strictObject(settingsFields)
export type SettingsInput = z.infer<typeof settingsInputSchema>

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
