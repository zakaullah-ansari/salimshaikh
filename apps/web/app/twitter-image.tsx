import { ogAlt, ogSize, renderDefaultOgImage } from "./_og/default-og"

export const alt = ogAlt
export const size = ogSize
export const contentType = "image/png"

/** Default Twitter card for routes without bespoke `twitter.images`. */
export default function TwitterImage() {
  return renderDefaultOgImage()
}
