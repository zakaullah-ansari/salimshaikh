import { notFound } from "next/navigation"
import { uuidSchema, type Actor } from "@workspace/schemas"

import { PageHeader } from "@/components/admin/page-header"

/** Validates UUID route param + admin fetch; triggers 404 when invalid/missing. */
export async function getAdminEntityOrNotFound<TDomain>(
  actor: Actor,
  rawId: string,
  fetcher: (actor: Actor, id: string) => Promise<TDomain | null>
): Promise<TDomain> {
  if (!uuidSchema.safeParse(rawId).success) notFound()
  const entity = await fetcher(actor, rawId)
  if (!entity) notFound()
  return entity
}

export function EntityFormShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={title} description={description} />
      {children}
    </div>
  )
}
