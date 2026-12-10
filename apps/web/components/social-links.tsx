import type * as React from "react"
import { GlobeIcon, GraduationCapIcon, MailIcon } from "lucide-react"

import { LinkedInIcon } from "@/components/brand-icons"
import type { SocialLink, SocialPlatform } from "@/data/profile"

export function SocialPlatformIcon({
  platform,
  className,
}: {
  platform: SocialPlatform | string
  className?: string
}) {
  switch (platform) {
    case "scholar":
      return <GraduationCapIcon aria-hidden="true" className={className} />
    case "linkedin":
      return <LinkedInIcon className={className} />
    case "email":
      return <MailIcon aria-hidden="true" className={className} />
    default:
      return <GlobeIcon aria-hidden="true" className={className} />
  }
}

/** Only http(s) links open a new tab; `mailto:` stays in the same context. */
export function socialAnchorProps(
  link: Pick<SocialLink, "href">
): Pick<React.AnchorHTMLAttributes<HTMLAnchorElement>, "target" | "rel"> {
  return /^https?:\/\//i.test(link.href)
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {}
}

/** True while a social link is a scoped search rather than a canonical profile. */
export function isScopedLookupLink(
  link: Pick<SocialLink, "href" | "platform">
): boolean {
  try {
    const url = new URL(link.href)
    if (
      link.platform === "scholar" &&
      url.hostname === "scholar.google.com" &&
      url.pathname === "/scholar"
    ) {
      return true
    }
    if (
      link.platform === "linkedin" &&
      /(^|\.)linkedin\.com$/i.test(url.hostname) &&
      /^\/(search|pub\/dir)\b/.test(url.pathname)
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}
