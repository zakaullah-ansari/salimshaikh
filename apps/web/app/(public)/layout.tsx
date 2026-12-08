import type { Metadata } from "next"

import { Footer } from "@/components/layout/footer"
import { Navbar } from "@/components/layout/navbar"
import { getPublicHome } from "@/lib/public/queries"
import {
  buildPersonJsonLd,
  buildPublicMetadata,
  serializeJsonLd,
} from "@/lib/public/seo"

export async function generateMetadata(): Promise<Metadata> {
  const home = await getPublicHome()
  return buildPublicMetadata(home)
}

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const home = await getPublicHome()
  const personJsonLd = buildPersonJsonLd(home)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(personJsonLd),
        }}
      />
      <Navbar
        profile={home.profile}
        navigation={home.navigation}
        scholarLink={home.scholarLink}
        linkedInLink={home.linkedInLink}
      />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer
        profile={home.profile}
        navigation={home.navigation}
        scholarLink={home.scholarLink}
        linkedInLink={home.linkedInLink}
      />
    </>
  )
}
