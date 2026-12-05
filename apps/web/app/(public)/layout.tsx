import type { Metadata } from "next"

import { Footer } from "@/components/layout/footer"
import { Navbar } from "@/components/layout/navbar"
import { education, profile, researchAreas, socialLinks } from "@/data/profile"

const siteDescription = `Academic portfolio of ${profile.name}, ${profile.role} of ${profile.departmentShort} at ${profile.institution}, New Panvel. Research in ${profile.tagline}.`

export const metadata: Metadata = {
  description: siteDescription,
  keywords: [
    "Salim G. Shaikh",
    "Salim Shaikh",
    "AIKTC",
    "CSE AIML",
    "Machine Learning",
    "Dengue Prediction",
    "Healthcare Recommender Systems",
    "Ensemble Classifiers",
    "Vector-Borne Disease",
  ],
  authors: [{ name: profile.name }],
  creator: profile.name,
  openGraph: {
    type: "profile",
    title: `${profile.name} — Academic Portfolio`,
    description: siteDescription,
    siteName: profile.name,
    locale: "en_IN",
  },
  twitter: {
    card: "summary",
    title: `${profile.name} — Academic Portfolio`,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
}

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  honorificPrefix: "Dr.",
  jobTitle: profile.role,
  description: profile.introduction,
  worksFor: {
    "@type": "CollegeOrUniversity",
    name: profile.institution,
    department: {
      "@type": "Organization",
      name: profile.department,
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "New Panvel",
      addressRegion: "Maharashtra",
      addressCountry: "IN",
    },
  },
  alumniOf: education.map((item) => ({
    "@type": "CollegeOrUniversity",
    name: item.institution,
  })),
  knowsAbout: researchAreas.map((area) => area.title),
  sameAs: socialLinks.map((link) => link.href),
}

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Navbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  )
}
