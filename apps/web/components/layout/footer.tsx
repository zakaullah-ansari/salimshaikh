import Link from "next/link"
import { Button } from "@workspace/ui/components/button"
import { Separator } from "@workspace/ui/components/separator"
import { GraduationCapIcon } from "lucide-react"

import { LinkedInIcon } from "@/components/brand-icons"
import {
  linkedInLink as defaultLinkedInLink,
  navigation as defaultNavigation,
  scholarLink as defaultScholarLink,
  type NavItem,
  type SocialLink,
} from "@/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  type PublicProfileView,
} from "@/lib/public/view-model"

interface FooterProps {
  profile?: PublicProfileView
  navigation?: readonly NavItem[]
  scholarLink?: SocialLink
  linkedInLink?: SocialLink | null
}

export function Footer({
  profile = BASELINE_PROFILE_VIEW,
  navigation = defaultNavigation,
  scholarLink = defaultScholarLink,
  linkedInLink = defaultLinkedInLink,
}: FooterProps) {
  const year = new Date().getFullYear()
  const locality = profile.locality.split(",")[0]?.trim() || profile.locality

  return (
    <footer className="mt-8 px-4 pb-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl rounded-3xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm space-y-3">
            <Link
              href="#top"
              className="inline-flex items-center gap-3 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                {profile.monogram}
              </span>
              <span className="font-heading text-base font-semibold text-foreground">
                {profile.name}
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {profile.role}, {profile.departmentShort}
              <br />
              {profile.institution}, {locality}.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-2 gap-y-1"
          >
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={scholarLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Google Scholar"
                />
              }
              className="rounded-full"
              nativeButton={false}
            >
              <GraduationCapIcon data-icon="inline-start" />
              Scholar
            </Button>
            {linkedInLink && (
              <Button
                variant="outline"
                size="icon-sm"
                render={
                  <a
                    href={linkedInLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={linkedInLink.label || "LinkedIn"}
                  />
                }
                className="rounded-full"
                nativeButton={false}
              >
                <LinkedInIcon />
              </Button>
            )}
          </div>
        </div>

        <Separator className="my-6 bg-border/80" />

        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {year} {profile.name}. All rights reserved.
          </p>
          <p>
            Academic portfolio &middot; Next.js &amp; shadcn/ui Maia &middot;
            Press{" "}
            <kbd className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-foreground/10">
              D
            </kbd>{" "}
            to switch theme
          </p>
        </div>
      </div>
    </footer>
  )
}
