import {
  createExperienceAction,
  reorderExperiencesAction,
  updateExperienceAction,
  type ExperienceFormState,
} from "@workspace/actions/experience"
import type { Experience } from "@workspace/schemas"
import {
  getExperienceForAdmin,
  listAdminExperiences,
} from "@workspace/services"

import { ExperienceForm } from "@/app/(admin)/admin/experience/_components/experience-form"
import { ExperiencesTable } from "@/app/(admin)/admin/experience/_components/experience-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/experience"

export const pages = defineAdminModulePages<Experience, ExperienceFormState>({
  basePath: BASE,
  navTitle: "Experience",
  listDescription:
    "Academic, research, and industry appointments with tenure and highlights.",
  entityLabel: "Experience entry",
  entityPlural: "experience entries",
  emptyTitle: "No experience entries yet",
  emptyDescription:
    "Add your current and past appointments. Current roles are featured first.",
  newDescription: "Add a role with organization, tenure, and key highlights.",
  getRowTitle: (row) => row.role,
  Table: ExperiencesTable,
  reorder: {
    action: reorderExperiencesAction,
    getSubtitle: (row) => row.organization,
  },
  listAdmin: listAdminExperiences,
  getForAdmin: getExperienceForAdmin,
  createAction: createExperienceAction,
  updateAction: updateExperienceAction,
  Form: ExperienceForm,
})
