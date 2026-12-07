import type { Metadata } from "next"
import Link from "next/link"
import { requireAdminOrRedirect } from "@workspace/actions/server"

import { AdminNav } from "@/components/admin/admin-nav"
import { AdminTopbar } from "@/components/admin/admin-topbar"
import { AdminNoticeProvider } from "@/components/admin/crud/notice-provider"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
}

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Defense-in-depth: proxy.ts checks cookie presence only; this layout
  // validates the DB-backed session (12h idle / 7d absolute) on every render.
  const actor = await requireAdminOrRedirect("/admin")

  return (
    <AdminNoticeProvider>
      <div className="flex min-h-svh flex-1">
        <aside className="sticky top-0 hidden h-svh w-68 shrink-0 flex-col border-e bg-card/40 lg:flex">
          <div className="flex h-16 shrink-0 items-center border-b px-6">
            <Link
              href="/admin"
              className="flex min-w-0 items-center gap-3 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground shadow-xs"
              >
                SG
              </span>
              <span className="min-w-0">
                <span className="block truncate font-heading text-sm font-semibold">
                  Portfolio Admin
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  Single-admin workspace
                </span>
              </span>
            </Link>
          </div>
          <div className="flex min-h-0 flex-1 flex-col pt-4">
            <AdminNav />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar actor={actor} />
          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8"
          >
            {children}
          </main>
        </div>
      </div>
    </AdminNoticeProvider>
  )
}
