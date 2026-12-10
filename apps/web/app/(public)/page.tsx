import { AboutSection } from "@/components/sections/about-section"
import { ContactSection } from "@/components/sections/contact-section"
import { FaqSection } from "@/components/sections/faq-section"
import { HeroSection } from "@/components/sections/hero-section"
import { MethodologySection } from "@/components/sections/methodology-section"
import { PublicationsSection } from "@/components/sections/publications-section"
import { ResearchSection } from "@/components/sections/research-section"
import { TeachingSection } from "@/components/sections/teaching-section"
import { getPublicHome } from "@/lib/public/queries"
import { buildScholarlyArticlesJsonLd, serializeJsonLd } from "@/lib/public/seo"

/**
 * Build-time prerender uses the verified baseline (no DB access in `next build`).
 * Route-level `revalidate` (literal required by Next segment-config static
 * analysis; matches `PUBLIC_REVALIDATE_SECONDS` in `lib/public/queries.ts`)
 * bounds cold-deploy shell staleness. Once rendered at runtime, `unstable_cache`
 * attaches every `CACHE_TAGS` entry so admin writes expire both the data cache
 * and `/` immediately (`updateTag` + `revalidatePath`).
 */
export const revalidate = 300

export default async function HomePage() {
  const home = await getPublicHome()
  const publicationsJsonLd = buildScholarlyArticlesJsonLd(home)

  return (
    <>
      {publicationsJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(publicationsJsonLd),
          }}
        />
      ) : null}
      <HeroSection
        profile={home.profile}
        almaMaters={home.almaMaters}
        affiliationStrip={home.affiliationStrip}
        education={home.education}
        publications={home.publications}
        stats={home.stats}
      />
      <AboutSection
        profile={home.profile}
        education={home.education}
        stats={home.stats}
      />
      <ResearchSection
        areas={home.researchAreas}
        publications={home.publications}
        collaborationNote={home.profile.collaborationNote}
      />
      <PublicationsSection
        publications={home.publications}
        filters={home.publicationFilters}
        scholarLink={home.scholarLink}
      />
      <MethodologySection
        workflow={home.researchWorkflow}
        standards={home.processStandards}
        institutionShort={home.profile.institutionShort}
      />
      <TeachingSection courses={home.courses} profile={home.profile} />
      <FaqSection faqs={home.faqs} scholarLink={home.scholarLink} />
      <ContactSection
        profile={home.profile}
        socialLinks={home.socialLinks}
        linkedInLink={home.linkedInLink}
        scholarLink={home.scholarLink}
      />
    </>
  )
}
