import type { Metadata } from "next"
import { updatePublicationAction } from "@workspace/actions/publications"
import { requireAdminOrRedirect } from "@workspace/actions/server"
import { uuidSchema } from "@workspace/schemas"
import { getPublicationForAdmin } from "@workspace/services"

import {
  EntityFormShell,
  getAdminEntityOrNotFound,
} from "@/components/admin/crud/entity-form-page"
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
  const publication = await getAdminEntityOrNotFound(
    actor,
    id,
    getPublicationForAdmin
  )

  return (
    <EntityFormShell title="Edit publication" description={publication.title}>
      <PublicationForm
        mode="edit"
        publication={publication}
        action={updatePublicationAction}
      />
    </EntityFormShell>
  )
}
