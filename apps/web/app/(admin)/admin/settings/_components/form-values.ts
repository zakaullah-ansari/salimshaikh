import type { Settings, SettingsInput } from "@workspace/schemas"

export function toSettingsFormValues(item: Settings): SettingsInput {
  return {
    seoTitle: item.seoTitle,
    seoDescription: item.seoDescription,
    ogImageMediaId: item.ogImageMediaId,
    siteUrl: item.siteUrl,
    analyticsId: item.analyticsId,
  }
}
