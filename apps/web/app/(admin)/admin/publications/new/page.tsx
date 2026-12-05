import type { Metadata } from "next"
import { createPublicationAction } from "@workspace/actions/publications"

import { EntityFormShell } from "@/components/admin/crud/entity-form-page"
import { PublicationForm } from "../_components/publication-form"

export const metadata: Metadata = {
  title: "New publication",
}

export default function NewPublicationPage() {
  return (
    <EntityFormShell
      title="New publication"
      description="Create a draft or publish immediately. Every change is recorded in the audit log."
    >
      <PublicationForm mode="create" action={createPublicationAction} />
    </EntityFormShell>
  )
}
