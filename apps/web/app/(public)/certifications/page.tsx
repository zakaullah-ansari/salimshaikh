import type { Metadata } from "next"
import {
  ArrowUpRightIcon,
  BadgeCheckIcon,
  Building2Icon,
  CalendarDaysIcon,
  FileTextIcon,
  FingerprintIcon,
} from "lucide-react"

import {
  EmptyCollectionState,
  ListingContainer,
  PlainText,
  PublicPageHeader,
} from "@/components/public/listing"
import {
  getCachedPublicCertifications,
  getPublicHome,
} from "@/lib/public/queries"
import { buildRouteMetadata } from "@/lib/public/seo"
import {
  formatIsoDayMonthYear,
  formatIsoMonthYear,
} from "@/lib/public/view-model"

export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const home = await getPublicHome()
  return buildRouteMetadata({
    title: "Certifications",
    description: `Professional certifications and credentials earned by ${home.profile.name} across computer science, machine learning and teaching.`,
    path: "/certifications",
    siteUrl: home.seo.siteUrl,
    siteName: home.profile.name,
    image: home.seo.ogImage,
  })
}

export default async function CertificationsPage() {
  const [home, certifications] = await Promise.all([
    getPublicHome(),
    getCachedPublicCertifications(),
  ])

  return (
    <section aria-labelledby="page-heading">
      <PublicPageHeader
        eyebrow="Credentials"
        title="Certifications"
        description="Verified professional credentials, with links to the issuing body where a public verification page exists."
      />
      <ListingContainer>
        {certifications.length === 0 ? (
          <EmptyCollectionState
            icon={BadgeCheckIcon}
            title="No certifications published yet"
            hint="Verified credentials will appear here once published from the admin console, along with public verification links when the issuer provides them."
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {certifications.map((certification) => {
              const issued = formatIsoMonthYear(certification.issuedOn)
              const expires = formatIsoMonthYear(certification.expiresOn)
              const issuedDay = formatIsoDayMonthYear(certification.issuedOn)
              const media = certification.media
              const isImage = media?.mime.startsWith("image/") ?? false
              return (
                <li key={certification.id} className="flex">
                  <article className="flex h-full w-full flex-col overflow-hidden rounded-3xl bg-card shadow-xs ring-1 ring-foreground/8">
                    {media && isImage && (
                      // eslint-disable-next-line @next/next/no-img-element -- dynamic R2 URLs; mirrors media-thumb convention
                      <img
                        src={media.url}
                        alt={media.alt}
                        loading="lazy"
                        decoding="async"
                        width={media.width ?? undefined}
                        height={media.height ?? undefined}
                        className="h-40 w-full object-cover"
                      />
                    )}
                    <div className="flex grow flex-col gap-3 p-6">
                      <div
                        aria-hidden="true"
                        className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong"
                      >
                        <BadgeCheckIcon className="size-6" />
                      </div>
                      <h2 className="font-heading text-lg leading-snug font-semibold text-balance text-foreground">
                        {certification.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2Icon
                            className="size-4"
                            aria-hidden="true"
                          />
                          {certification.issuer}
                        </span>
                        {(issued || expires) && (
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDaysIcon
                              className="size-4"
                              aria-hidden="true"
                            />
                            {issued ? `Issued ${issued}` : ""}
                            {issued && expires ? " · " : ""}
                            {expires ? `Expires ${expires}` : ""}
                          </span>
                        )}
                      </div>
                      {certification.description && (
                        <PlainText
                          text={certification.description}
                          className="space-y-2 text-sm leading-relaxed text-foreground/90"
                        />
                      )}
                      {certification.credentialId && (
                        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <FingerprintIcon
                            className="size-4"
                            aria-hidden="true"
                          />
                          <span className="font-mono">
                            {certification.credentialId}
                          </span>
                          {issuedDay && <span>· {issuedDay}</span>}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
                        {certification.credentialUrl && (
                          <a
                            href={certification.credentialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-primary-strong transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            Verify credential
                            <ArrowUpRightIcon
                              className="size-4"
                              aria-hidden="true"
                            />
                          </a>
                        )}
                        {media && !isImage && (
                          <a
                            href={media.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <FileTextIcon
                              className="size-4"
                              aria-hidden="true"
                            />
                            View certificate
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </ListingContainer>
    </section>
  )
}
