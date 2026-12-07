import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Badge } from "@workspace/ui/components/badge"
import { buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import { PageHeader } from "@/components/admin/page-header"
import { findNavItemBySlug } from "@/lib/admin/nav-config"

interface QueuedModulePageProps {
  params: Promise<{ module: string }>
}

export async function generateMetadata({
  params,
}: QueuedModulePageProps): Promise<Metadata> {
  const { module: slug } = await params
  const item = findNavItemBySlug(slug)
  return { title: item?.label ?? "Not found" }
}

/**
 * Interim route for modules scheduled in Steps 5–9. Static routes added in
 * later steps take precedence over this dynamic segment automatically.
 */
export default async function QueuedModulePage({
  params,
}: QueuedModulePageProps) {
  const { module: slug } = await params
  const item = findNavItemBySlug(slug)
  if (!item || item.slug === "overview") notFound()

  const Icon = item.icon

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={item.label}
        description={item.description}
        actions={
          <Badge variant="outline" className="rounded-full">
            Phase 6 · Step {item.step}
          </Badge>
        }
      />
      <Card className="shadow-sm">
        <CardHeader className="gap-4">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <CardTitle>Scheduled for Step {item.step}</CardTitle>
          <CardDescription>
            This module is not implemented yet. It ships in Phase 6 Step{" "}
            {item.step} with draft/publish/archive states, ordering, soft
            delete, and audit logging.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/admin"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-fit rounded-full"
            )}
          >
            Back to overview
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
