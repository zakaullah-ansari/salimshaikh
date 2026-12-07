import {
  createCertificationAction,
  reorderCertificationsAction,
  updateCertificationAction,
  type CertificationFormState,
} from "@workspace/actions/certifications"
import type { Certification } from "@workspace/schemas"
import {
  getCertificationForAdmin,
  listAdminCertifications,
} from "@workspace/services"

import { CertificationForm } from "@/app/(admin)/admin/certifications/_components/certification-form"
import { CertificationsTable } from "@/app/(admin)/admin/certifications/_components/certification-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/certifications"

export const pages = defineAdminModulePages<
  Certification,
  CertificationFormState
>({
  basePath: BASE,
  navTitle: "Certifications",
  listDescription:
    "Professional certifications, FDPs, and verifiable credentials.",
  entityLabel: "Certification",
  entityPlural: "certifications",
  emptyTitle: "No certifications yet",
  emptyDescription:
    "Add professional certifications and faculty development credentials.",
  newDescription:
    "Add a certification with issue/expiry dates and verification link.",
  getRowTitle: (row) => row.title,
  Table: CertificationsTable,
  reorder: {
    action: reorderCertificationsAction,
    getSubtitle: (row) => row.issuer,
  },
  listAdmin: listAdminCertifications,
  getForAdmin: getCertificationForAdmin,
  createAction: createCertificationAction,
  updateAction: updateCertificationAction,
  Form: CertificationForm,
})
