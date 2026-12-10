import type { Metadata, Viewport } from "next"
import { DirectionProvider } from "@workspace/ui/components/direction"

import "@workspace/ui/globals.css"

import { ThemeProvider } from "@/components/theme-provider"
import { profile } from "@/data/profile"
import { normalizePublicSiteUrl } from "@/lib/public/view-model"

export const metadata: Metadata = {
  metadataBase: new URL(
    normalizePublicSiteUrl(process.env.NEXT_PUBLIC_SITE_URL)
  ),
  title: {
    default: `${profile.name} — ${profile.role}, ${profile.departmentShort} @ ${profile.institutionShort}`,
    template: `%s — ${profile.name}`,
  },
  description: `Academic portfolio of ${profile.name}, ${profile.departmentShort} at ${profile.institutionShort}.`,
  applicationName: `${profile.name} — Academic Portfolio`,
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141414" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className="font-sans antialiased"
    >
      <body className="flex min-h-svh flex-col bg-background text-foreground">
        {/* Content is English (LTR); DirectionProvider + logical Tailwind utilities
            (ms-/me-/ps-/pe-/start-/end-) keep every component RTL-ready. */}
        <DirectionProvider direction="ltr">
          <ThemeProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Skip to main content
            </a>
            {children}
          </ThemeProvider>
        </DirectionProvider>
      </body>
    </html>
  )
}
