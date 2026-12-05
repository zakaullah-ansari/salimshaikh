import type { Metadata } from "next"
import { createPublicationAction } from "@workspace/actions/publications"

import { PageHeader } from "@/components/admin/page-header"
import { PublicationForm } from "../_components/publication-form"

export const metadata: Metadata = {
  title: "New publication",
}

export default function NewPublicationPage() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="New publication"
        description="Create a draft or publish immediately. Every change is recorded in the audit log."
      />
      <PublicationForm mode="create" action={createPublicationAction} />
    </div>
  )
}
