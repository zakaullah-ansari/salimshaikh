import {
  createAchievementAction,
  reorderAchievementsAction,
  updateAchievementAction,
  type AchievementFormState,
} from "@workspace/actions/achievements"
import type { Achievement } from "@workspace/schemas"
import {
  getAchievementForAdmin,
  listAdminAchievements,
} from "@workspace/services"

import { AchievementForm } from "@/app/(admin)/admin/achievements/_components/achievement-form"
import { AchievementsTable } from "@/app/(admin)/admin/achievements/_components/achievement-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/achievements"

export const pages = defineAdminModulePages<Achievement, AchievementFormState>({
  basePath: BASE,
  navTitle: "Achievements",
  listDescription:
    "Awards, grants, patents, fellowships, and professional recognitions.",
  entityLabel: "Achievement",
  entityPlural: "achievements",
  emptyTitle: "No achievements yet",
  emptyDescription:
    "Record awards, grants, patents, and honors. Use Reorder to control how they appear.",
  newDescription:
    "Add an award or recognition with optional date and verification link.",
  getRowTitle: (row) => row.title,
  reorder: {
    action: reorderAchievementsAction,
    getSubtitle: (row) => row.issuer || null,
  },
  listAdmin: listAdminAchievements,
  getForAdmin: getAchievementForAdmin,
  createAction: createAchievementAction,
  updateAction: updateAchievementAction,
  Form: AchievementForm,
  Table: AchievementsTable,
})
