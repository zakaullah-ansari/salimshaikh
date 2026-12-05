import { slugifyTitle } from "@workspace/schemas"
import { ServiceError } from "../errors"

export { slugifyTitle }

const MAX_ATTEMPTS = 100

export type SlugTakenCheck = (candidate: string) => boolean | Promise<boolean>

/**
 * Reserves `base`, `${base}-2`, …, `${base}-100` (excluding `excludeId` in the
 * caller's lookup) so editing an item's title never collides with itself.
 */
export async function ensureUniqueSlug(
  baseInput: string,
  isTaken: SlugTakenCheck,
  maxLength = 160
): Promise<string> {
  const base = slugifyTitle(baseInput, maxLength)
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const candidate =
      attempt === 1
        ? base
        : `${base.slice(0, maxLength - String(attempt).length - 1).replace(/-+$/, "")}-${attempt}`
    if (!(await isTaken(candidate))) return candidate
  }
  throw new ServiceError(
    "CONFLICT",
    "Could not generate a unique slug. Choose a custom slug."
  )
}
