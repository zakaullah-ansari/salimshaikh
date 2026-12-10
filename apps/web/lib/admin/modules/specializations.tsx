import {
  createSpecializationAction,
  reorderSpecializationsAction,
  updateSpecializationAction,
  type SpecializationFormState,
} from "@workspace/actions/specializations"
import type { Specialization } from "@workspace/schemas"
import {
  getSpecializationForAdmin,
  listAdminSpecializations,
} from "@workspace/services"

import { SpecializationForm } from "@/app/(admin)/admin/specializations/_components/specialization-form"
import { SpecializationsTable } from "@/app/(admin)/admin/specializations/_components/specialization-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/specializations"

export const pages = defineAdminModulePages<
  Specialization,
  SpecializationFormState
>({
  basePath: BASE,
  navTitle: "Specializations",
  listDescription:
    "Research focus areas rendered as an asymmetric bento grid on the public portfolio.",
  entityLabel: "Specialization",
  entityPlural: "specializations",
  emptyTitle: "No specializations yet",
  emptyDescription:
    "Add your flagship and supporting research areas. Drafts stay private until published.",
  newDescription:
    "Create a research bento card with its icon, diagram, and layout options.",
  getRowTitle: (row) => row.title,
  reorder: {
    action: reorderSpecializationsAction,
    getSubtitle: (row) => row.eyebrow || `/${row.slug}`,
  },
  listAdmin: listAdminSpecializations,
  getForAdmin: getSpecializationForAdmin,
  createAction: createSpecializationAction,
  updateAction: updateSpecializationAction,
  Form: SpecializationForm,
  Table: SpecializationsTable,
})
