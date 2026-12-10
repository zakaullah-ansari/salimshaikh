import {
  createFaqAction,
  reorderFaqsAction,
  updateFaqAction,
  type FaqFormState,
} from "@workspace/actions/faqs"
import type { Faq } from "@workspace/schemas"
import { getFaqForAdmin, listAdminFaqs } from "@workspace/services"

import { FaqForm } from "@/app/(admin)/admin/faqs/_components/faq-form"
import { FaqsTable } from "@/app/(admin)/admin/faqs/_components/faq-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/faqs"

export const pages = defineAdminModulePages<Faq, FaqFormState>({
  basePath: BASE,
  navTitle: "FAQs",
  listDescription:
    "Frequently asked questions for students, research scholars, and collaborators.",
  entityLabel: "FAQ",
  entityPlural: "FAQs",
  emptyTitle: "No FAQs yet",
  emptyDescription:
    "Answer common questions about supervision, collaboration, and teaching.",
  newDescription: "Write a question and its public answer.",
  getRowTitle: (row) => row.question,
  Table: FaqsTable,
  reorder: {
    action: reorderFaqsAction,
    getSubtitle: (row) => null,
  },
  listAdmin: listAdminFaqs,
  getForAdmin: getFaqForAdmin,
  createAction: createFaqAction,
  updateAction: updateFaqAction,
  Form: FaqForm,
})
