import type { Metadata } from "next"
import { Suspense } from "react"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { saveSettingsAction } from "@workspace/actions/settings"
import { createDefaultSettingsInput, siteUrlSchema } from "@workspace/schemas"
import { getSettingsForAdmin } from "@workspace/services"
import { Badge } from "@workspace/ui/components/badge"

import { SavedNotice } from "@/components/admin/crud/saved-notice"
import { EntityFormShell } from "@/components/admin/crud/entity-form-page"

import { SettingsForm } from "./_components/settings-form"
import { toSettingsFormValues } from "./_components/form-values"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "SEO & settings",
}

function defaultSiteUrl(): string {
  const parsed = siteUrlSchema.safeParse(process.env.NEXT_PUBLIC_SITE_URL)
  return parsed.success ? parsed.data : "http://localhost:3000"
}

export default async function AdminSettingsPage() {
  const actor = await requireAdminOrRedirect("/admin/settings")
  const item = await getSettingsForAdmin(actor)
  const values = item
    ? toSettingsFormValues(item)
    : createDefaultSettingsInput(defaultSiteUrl())

  return (
    <>
      <Suspense fallback={null}>
        <SavedNotice entityLabel="SEO settings" />
      </Suspense>
      <EntityFormShell
        title="SEO & settings"
        description="Manage canonical site URL, default search metadata, social share image, and analytics ID."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={item ? "secondary" : "outline"}
            className="rounded-full"
          >
            {item ? "Saved in database" : "Verified defaults · not saved yet"}
          </Badge>
          {!item ? (
            <span className="text-xs text-muted-foreground">
              Prefilled from verified portfolio metadata and{" "}
              <code className="font-mono">NEXT_PUBLIC_SITE_URL</code>.
            </span>
          ) : null}
        </div>
        <SettingsForm item={item} values={values} action={saveSettingsAction} />
      </EntityFormShell>
    </>
  )
}
