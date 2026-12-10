import type { Metadata } from "next"
import Link from "next/link"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { Badge } from "@workspace/ui/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { ArrowUpRight } from "lucide-react"

import {
  EnvironmentStatusCard,
  getEnvironmentStatus,
} from "@/components/admin/environment-status"
import { PageHeader } from "@/components/admin/page-header"
import { ADMIN_NAV_ITEMS } from "@/lib/admin/nav-config"

export const metadata: Metadata = {
  title: "Overview",
}

export default async function AdminDashboardPage() {
  const actor = await requireAdminOrRedirect("/admin")
  const envGroups = getEnvironmentStatus()
  const modules = ADMIN_NAV_ITEMS.filter((item) => item.slug !== "overview")
  const readyCount = envGroups.filter((group) => group.ready).length
  const allModulesReady = modules.every((item) => item.implemented)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Overview"
        description={`Signed in as ${actor.email}. Manage every section of the public academic portfolio from one workspace.`}
        actions={
          <Badge variant="secondary" className="rounded-full">
            {readyCount}/{envGroups.length} env groups configured
          </Badge>
        }
      />

      <EnvironmentStatusCard groups={envGroups} />

      <section
        aria-labelledby="modules-heading"
        className="flex flex-col gap-4"
      >
        <div>
          <h2
            id="modules-heading"
            className="font-heading text-lg font-semibold"
          >
            Content & system modules
          </h2>
          <p className="text-sm text-muted-foreground">
            {allModulesReady
              ? `All ${modules.length} workspace, content, and system modules are ready.`
              : "Modules unlock in order across Phase 6 Steps 5–9."}
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  className="group flex h-full flex-col gap-4 rounded-2xl bg-card p-6 ring-1 ring-foreground/10 transition-shadow hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge
                      variant={item.implemented ? "secondary" : "outline"}
                      className="rounded-full text-[11px]"
                    >
                      {item.implemented ? "Ready" : `Step ${item.step}`}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <h3 className="flex items-center gap-1.5 font-heading text-base font-medium">
                      {item.label}
                      <ArrowUpRight
                        className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-safe:transition-transform rtl:group-hover:-translate-x-0.5"
                        aria-hidden="true"
                      />
                    </h3>
                    <p className="text-sm text-pretty text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
