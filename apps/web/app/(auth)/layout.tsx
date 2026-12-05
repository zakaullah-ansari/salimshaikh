import type { Metadata } from "next"

import { ModeToggle } from "@/components/mode-toggle"

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false, nocache: true },
}

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <main
      id="main-content"
      className="relative flex min-h-svh flex-1 items-center justify-center bg-muted/30 px-4 py-12"
    >
      <div className="absolute end-4 top-4">
        <ModeToggle />
      </div>
      {children}
    </main>
  )
}
