import type { Metadata } from "next"
import { Suspense } from "react"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { saveProfileAction } from "@workspace/actions/profile"
import { createDefaultProfileInput } from "@workspace/schemas"
import { getProfileForAdmin } from "@workspace/services"
import { Badge } from "@workspace/ui/components/badge"

import { SavedNotice } from "@/components/admin/crud/saved-notice"
import { EntityFormShell } from "@/components/admin/crud/entity-form-page"

import { ProfileForm } from "./_components/profile-form"
import { toProfileFormValues } from "./_components/form-values"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Profile",
}

export default async function AdminProfilePage() {
  const actor = await requireAdminOrRedirect("/admin/profile")
  const item = await getProfileForAdmin(actor)
  const values = item ? toProfileFormValues(item) : createDefaultProfileInput()

  return (
    <>
      <Suspense fallback={null}>
        <SavedNotice entityLabel="Profile" />
      </Suspense>
      <EntityFormShell
        title="Profile"
        description="Single source of truth for identity, hero copy, biography, links, alma maters, and research methodology."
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
              Review the prefilled AIKTC brief values and save to persist this
              singleton.
            </span>
          ) : null}
        </div>
        <ProfileForm item={item} values={values} action={saveProfileAction} />
      </EntityFormShell>
    </>
  )
}
