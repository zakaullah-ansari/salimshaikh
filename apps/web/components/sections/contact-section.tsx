import { Button } from "@workspace/ui/components/button"
import {
  ArrowUpRightIcon,
  Building2Icon,
  CheckIcon,
  MapPinIcon,
  SparklesIcon,
} from "lucide-react"

import {
  SocialPlatformIcon,
  isScopedLookupLink,
  socialAnchorProps,
} from "@/components/social-links"
import {
  linkedInLink as defaultLinkedInLink,
  scholarLink as defaultScholarLink,
  socialLinks as defaultSocialLinks,
  type SocialLink,
} from "@/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  type PublicProfileView,
} from "@/lib/public/view-model"

const collaborationTopics = [
  "Healthcare Recommender Systems",
  "Dengue & Vector-Borne Prediction",
  "CSE (AIML) Academic Collaboration",
] as const

interface ContactSectionProps {
  profile?: PublicProfileView
  socialLinks?: readonly SocialLink[]
  linkedInLink?: SocialLink | null
  scholarLink?: SocialLink
}

/**
 * UIAble final CTA banner adapted to Maia geometry & semantic emerald tokens:
 * concentric rings, headline + copy + primary action + 3 check items, paired
 * with Scholar / LinkedIn cards and verified institutional contact details.
 */
export function ContactSection({
  profile = BASELINE_PROFILE_VIEW,
  socialLinks = defaultSocialLinks,
  linkedInLink = defaultLinkedInLink,
  scholarLink = defaultScholarLink,
}: ContactSectionProps) {
  const hasScopedLookup = socialLinks.some(isScopedLookupLink)
  const primaryAction: { href: string; label: string; external: boolean } =
    linkedInLink
      ? {
          href: linkedInLink.href,
          label: "Connect on LinkedIn",
          external: /^https?:\/\//i.test(linkedInLink.href),
        }
      : profile.email
        ? {
            href: `mailto:${profile.email}`,
            label: `Email ${profile.name}`,
            external: false,
          }
        : {
            href: scholarLink.href,
            label: "Open Google Scholar",
            external: true,
          }
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="px-4 pt-8 pb-20 sm:px-6 sm:pb-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="relative isolate overflow-hidden rounded-3xl bg-primary-deep p-6 text-primary-foreground shadow-md sm:p-10 lg:p-14">
          {/* Concentric ring geometry (UIAble CTA signature) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-28 -top-28 size-80 rounded-full border-[36px] border-white/8 sm:size-96"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -start-32 -bottom-40 size-96 rounded-full bg-linear-to-br from-white/14 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -start-38 -bottom-46 size-96 rounded-full border border-white/10"
          />

          <div className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col items-start gap-6 lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/15">
                <SparklesIcon aria-hidden="true" className="size-3.5" />
                Research &amp; Academic Collaboration
              </span>

              <div className="space-y-4">
                <h2
                  id="contact-heading"
                  className="font-heading text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl sm:leading-[1.15] lg:text-[2.75rem]"
                >
                  Let&rsquo;s advance machine learning{" "}
                  <span className="text-emerald-200">
                    for predictive healthcare.
                  </span>
                </h2>
                <p className="max-w-xl text-base leading-relaxed text-white/90">
                  {profile.collaborationNote}
                </p>
              </div>

              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-1">
                {collaborationTopics.map((topic) => (
                  <li
                    key={topic}
                    className="flex items-center gap-2.5 text-sm font-medium text-white"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/15"
                    >
                      <CheckIcon className="size-3" />
                    </span>
                    {topic}
                  </li>
                ))}
              </ul>

              <div className="space-y-2.5 border-t border-white/15 pt-5 text-sm text-white/90">
                <p className="flex items-start gap-2.5">
                  <Building2Icon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-emerald-200"
                  />
                  <span>
                    {profile.department}
                    <br />
                    <span className="font-semibold text-white">
                      {profile.institution}
                    </span>
                  </span>
                </p>
                <p className="flex items-center gap-2.5">
                  <MapPinIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-emerald-200"
                  />
                  {profile.location}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-4 lg:col-span-5">
              {socialLinks.map((link) => (
                <a
                  key={`${link.platform}:${link.href}`}
                  href={link.href}
                  {...socialAnchorProps(link)}
                  className="group flex items-center gap-4 rounded-2xl bg-card p-5 text-card-foreground shadow-sm ring-1 ring-white/15 transition-all outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-deep"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
                  >
                    <SocialPlatformIcon
                      platform={link.platform}
                      className="size-5"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading text-base font-semibold text-foreground">
                      {link.label}
                    </span>
                    <span className="block text-sm break-words text-muted-foreground">
                      {link.description}
                    </span>
                  </span>
                  <ArrowUpRightIcon
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-strong rtl:group-hover:-translate-x-0.5"
                  />
                </a>
              ))}

              {hasScopedLookup && (
                <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
                  <p className="text-xs leading-relaxed text-white/90">
                    Note: Scoped search links above run targeted Google Scholar
                    or LinkedIn lookups until canonical profile URLs are
                    provided. Reach out via {profile.departmentShort} at{" "}
                    {profile.institutionShort}, {profile.locality}.
                  </p>
                </div>
              )}

              <Button
                variant="secondary"
                size="lg"
                render={
                  <a
                    href={primaryAction.href}
                    target={primaryAction.external ? "_blank" : undefined}
                    rel={
                      primaryAction.external ? "noopener noreferrer" : undefined
                    }
                  />
                }
                className="h-12 w-full rounded-full bg-white px-6 font-semibold text-primary-deep hover:bg-white/90"
                nativeButton={false}
              >
                {primaryAction.label}
                <ArrowUpRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
