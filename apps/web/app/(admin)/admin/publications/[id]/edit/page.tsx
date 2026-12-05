import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { updatePublicationAction } from "@workspace/actions/publications"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { uuidSchema } from "@workspace/schemas"
import { getPublicationForAdmin } from "@workspace/services"

import { PageHeader } from "@/components/admin/page-header"
import { PublicationForm } from "../../_components/publication-form"

interface EditPublicationPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({
  params,
}: EditPublicationPageProps): Promise<Metadata> {
  const { id } = await params
  if (!uuidSchema.safeParse(id).success)
    return { title: "Publication not found" }
  return { title: "Edit publication" }
}

export default async function EditPublicationPage({
  params,
}: EditPublicationPageProps) {
  const actor = await requireAdminOrRedirect("/admin/publications")
  const { id } = await params
  if (!uuidSchema.safeParse(id).success) notFound()

  const publication = await getPublicationForAdmin(actor, id)
  if (!publication) notFound()

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Edit publication" description={publication.title} />
      <PublicationForm
        mode="edit"
        publication={publication}
        action={updatePublicationAction}
      />
    </div>
  )
}
