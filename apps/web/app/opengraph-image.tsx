import { ogAlt, ogSize, renderDefaultOgImage } from "./_og/default-og"

export const alt = ogAlt
export const size = ogSize
export const contentType = "image/png"

/** Default OG card for routes without bespoke `openGraph.images`. */
export default function OpengraphImage() {
  return renderDefaultOgImage()
}
