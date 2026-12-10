import {
  getPrisma,
  toProfile,
  type PrismaClient,
  type ProfileRow,
} from "@workspace/db"
import {
  PROFILE_SINGLETON_KEY,
  optionalHttpsUrlSchema,
  profileInputSchema,
  type Actor,
  type Profile,
  type ProfileInput,
} from "@workspace/schemas"
import { assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import { createMediaRefValidator } from "../crud/media-refs"
import {
  saveSingletonItem,
  type SingletonSaveOutcome,
} from "../crud/singleton-service"

export const PROFILE_ENTITY = "Profile"

function toWriteData(input: ProfileInput): Record<string, unknown> {
  return {
    name: input.name,
    title: input.title,
    department: input.department,
    departmentShort: input.departmentShort,
    institution: input.institution,
    institutionShort: input.institutionShort,
    affiliation: input.affiliation,
    location: input.location || null,
    statusLabel: input.statusLabel || null,
    heroLine1: input.heroLine1 || null,
    heroLine2: input.heroLine2 || null,
    heroSummary: input.heroSummary || null,
    tagline: input.tagline,
    introduction: input.introduction || null,
    bio: input.bio,
    collaborationNote: input.collaborationNote || null,
    email: input.email || null,
    avatarMediaId: input.avatarMediaId,
    resumeMediaId: input.resumeMediaId,
    socials: input.socials,
    almaMaters: input.almaMaters,
    affiliationStrip: input.affiliationStrip,
    researchWorkflow: input.researchWorkflow,
    processStandards: input.processStandards,
  }
}

/** Returns the active singleton, or null when never saved (GET stays side-effect free). */
export async function getProfileForAdmin(
  actor: Actor | null | undefined,
  db: PrismaClient = getPrisma()
): Promise<Profile | null> {
  assertAdmin(actor)
  const row = await db.profile.findFirst({
    where: { key: PROFILE_SINGLETON_KEY, deletedAt: null },
  })
  return row ? toProfile(row) : null
}

export function saveProfile(
  actor: Actor | null | undefined,
  rawInput: unknown,
  expectedUpdatedAt: string | null | undefined = "",
  db: PrismaClient = getPrisma(),
  clock: Clock = systemClock
): Promise<SingletonSaveOutcome<Profile>> {
  return saveSingletonItem<ProfileRow, ProfileInput, Profile>(
    actor,
    rawInput,
    expectedUpdatedAt ?? "",
    db.profile,
    {
      singletonKey: PROFILE_SINGLETON_KEY,
      entityLabel: "profile",
      schema: profileInputSchema,
      mapRow: toProfile,
      toData: toWriteData,
      getRequestedStatus: (input) => input.status,
      validateMediaRefs: createMediaRefValidator(db),
      mediaRefs: (input) => [
        { field: "avatarMediaId", id: input.avatarMediaId, kind: "image" },
        { field: "resumeMediaId", id: input.resumeMediaId, kind: "resume" },
      ],
    },
    clock
  )
}

/**
 * Public selector: published singleton only; resolves `resumeUrl` from an
 * active (non-deleted) PDF Media row when it is a public HTTPS URL.
 */
export async function getPublicProfile(
  db: PrismaClient = getPrisma()
): Promise<Profile | null> {
  const row = await db.profile.findFirst({
    where: {
      key: PROFILE_SINGLETON_KEY,
      status: "PUBLISHED",
      deletedAt: null,
    },
    include: {
      resume: {
        select: { id: true, url: true, mime: true, deletedAt: true },
      },
    },
  })
  if (!row) return null

  const resume = row.resume
  const parsedResumeUrl =
    resume && !resume.deletedAt && resume.mime === "application/pdf"
      ? optionalHttpsUrlSchema.safeParse(resume.url)
      : null
  const resumeUrl = parsedResumeUrl?.success
    ? (parsedResumeUrl.data ?? null)
    : null

  return { ...toProfile(row), resumeUrl }
}
