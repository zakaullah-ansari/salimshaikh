import {
  getPrisma,
  toSettings,
  type PrismaClient,
  type SettingsRow,
} from "@workspace/db"
import {
  SETTINGS_SINGLETON_KEY,
  settingsInputSchema,
  type Actor,
  type Settings,
  type SettingsInput,
} from "@workspace/schemas"
import { assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import { createMediaRefValidator } from "../crud/media-refs"
import {
  saveSingletonItem,
  type SingletonSaveOutcome,
} from "../crud/singleton-service"

export const SETTINGS_ENTITY = "Settings"

function toWriteData(input: SettingsInput): Record<string, unknown> {
  const normalizedUrl = input.siteUrl.replace(/\/+$/, "")
  return {
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    ogImageMediaId: input.ogImageMediaId,
    siteUrl: normalizedUrl || input.siteUrl,
    analyticsId: input.analyticsId || null,
  }
}

/** Returns the active singleton, or null when never saved. */
export async function getSettingsForAdmin(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<Settings | null> {
  assertAdmin(actor)
  const row = await db.settings.findFirst({
    where: { key: SETTINGS_SINGLETON_KEY, deletedAt: null },
  })
  return row ? toSettings(row) : null
}

export function saveSettings(
  actor: Actor | null | undefined,
  rawInput: unknown,
  expectedUpdatedAt: string | null | undefined = "",
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<SingletonSaveOutcome<Settings>> {
  return saveSingletonItem<SettingsRow, SettingsInput, Settings>(
    actor,
    rawInput,
    expectedUpdatedAt ?? "",
    db.settings,
    {
      singletonKey: SETTINGS_SINGLETON_KEY,
      entityLabel: "SEO settings",
      schema: settingsInputSchema,
      mapRow: toSettings,
      toData: toWriteData,
      validateMediaRefs: createMediaRefValidator(db),
      mediaRefs: (input) => [
        { field: "ogImageMediaId", id: input.ogImageMediaId, kind: "image" },
      ],
    },
    clock
  )
}

/** Public selector: published singleton only. */
export async function getPublicSettings(
  db: PrismaClient = getPrisma()
): Promise<Settings | null> {
  const row = await db.settings.findFirst({
    where: {
      key: SETTINGS_SINGLETON_KEY,
      status: "PUBLISHED",
      deletedAt: null,
    },
  })
  return row ? toSettings(row) : null
}
