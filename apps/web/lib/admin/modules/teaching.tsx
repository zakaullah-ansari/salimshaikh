import {
  createTeachingAction,
  reorderTeachingAction,
  updateTeachingAction,
  type TeachingFormState,
} from "@workspace/actions/teaching"
import type { Teaching } from "@workspace/schemas"
import { getTeachingForAdmin, listAdminTeaching } from "@workspace/services"

import { TeachingForm } from "@/app/(admin)/admin/teaching/_components/teaching-form"
import { TeachingTable } from "@/app/(admin)/admin/teaching/_components/teaching-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/teaching"

export const pages = defineAdminModulePages<Teaching, TeachingFormState>({
  basePath: BASE,
  navTitle: "Teaching",
  listDescription:
    "Undergraduate and postgraduate courses taught across your academic career.",
  entityLabel: "Course",
  entityPlural: "courses",
  emptyTitle: "No courses yet",
  emptyDescription:
    "Add the UG and PG courses you teach. Use Reorder to group them as you like.",
  newDescription: "Add a course with its level, category, and syllabus focus.",
  getRowTitle: (row) => row.title,
  Table: TeachingTable,
  reorder: {
    action: reorderTeachingAction,
    getSubtitle: (row) => row.category || row.institution || null,
  },
  listAdmin: listAdminTeaching,
  getForAdmin: getTeachingForAdmin,
  createAction: createTeachingAction,
  updateAction: updateTeachingAction,
  Form: TeachingForm,
})
