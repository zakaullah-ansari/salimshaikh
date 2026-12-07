import {
  createEducationAction,
  reorderEducationAction,
  updateEducationAction,
  type EducationFormState,
} from "@workspace/actions/education"
import type { Education } from "@workspace/schemas"
import { getEducationForAdmin, listAdminEducation } from "@workspace/services"

import { EducationForm } from "@/app/(admin)/admin/education/_components/education-form"
import { EducationTable } from "@/app/(admin)/admin/education/_components/education-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/education"

export const pages = defineAdminModulePages<Education, EducationFormState>({
  basePath: BASE,
  navTitle: "Education",
  listDescription:
    "Degrees and academic qualifications, with your doctorate featured first.",
  entityLabel: "Education entry",
  entityPlural: "education entries",
  emptyTitle: "No education entries yet",
  emptyDescription: "Add your Ph.D., postgraduate, and undergraduate degrees.",
  newDescription:
    "Add a degree with institution, year, and optional thesis title.",
  getRowTitle: (row) => row.degree,
  Table: EducationTable,
  reorder: {
    action: reorderEducationAction,
    getSubtitle: (row) => row.institution,
  },
  listAdmin: listAdminEducation,
  getForAdmin: getEducationForAdmin,
  createAction: createEducationAction,
  updateAction: updateEducationAction,
  Form: EducationForm,
})
