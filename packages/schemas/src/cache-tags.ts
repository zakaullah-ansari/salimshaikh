/**
 * Next.js `"use cache"` / `revalidateTag(tag, "max")` / `updateTag(tag)` registry.
 * Every public selector uses these exact tags so Server Actions can invalidate
 * precisely the affected module (and `public:home` for homepage sections).
 */
export const CACHE_TAGS = {
  home: "public:home",
  profile: "profile",
  settings: "settings",
  publications: "publications",
  specializations: "specializations",
  articles: "articles",
  achievements: "achievements",
  blogs: "blogs",
  certifications: "certifications",
  teaching: "teaching",
  education: "education",
  experience: "experience",
  faqs: "faqs",
  media: "media",
} as const

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS]

export const ALL_CACHE_TAGS: readonly CacheTag[] = Object.values(CACHE_TAGS)

/** Tags invalidated when a homepage content module changes. */
export function cacheTagsForModule(
  module: Exclude<keyof typeof CACHE_TAGS, "home">
): readonly CacheTag[] {
  return [CACHE_TAGS[module], CACHE_TAGS.home]
}
