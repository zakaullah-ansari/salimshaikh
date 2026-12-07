import type { Profile, ProfileInput } from "@workspace/schemas"

/** Picks only `ProfileInput` fields so row metadata never enters form state. */
export function toProfileFormValues(item: Profile): ProfileInput {
  return {
    name: item.name,
    title: item.title,
    department: item.department,
    departmentShort: item.departmentShort,
    institution: item.institution,
    institutionShort: item.institutionShort,
    affiliation: item.affiliation,
    location: item.location,
    statusLabel: item.statusLabel,
    heroLine1: item.heroLine1,
    heroLine2: item.heroLine2,
    heroSummary: item.heroSummary,
    tagline: item.tagline,
    introduction: item.introduction,
    bio: item.bio,
    collaborationNote: item.collaborationNote,
    email: item.email,
    avatarMediaId: item.avatarMediaId,
    resumeMediaId: item.resumeMediaId,
    socials: item.socials,
    almaMaters: item.almaMaters,
    affiliationStrip: item.affiliationStrip,
    researchWorkflow: item.researchWorkflow,
    processStandards: item.processStandards,
    status: item.status,
  }
}
