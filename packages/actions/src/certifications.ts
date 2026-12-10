"use server"

import {
  decodeCertificationForm,
  certificationInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Certification,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  CERTIFICATION_ENTITY,
  createCertification,
  createCertificationStore,
  updateCertification,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type CertificationFormState = ContentFormState<Certification>

const handlers = createContentActionHandlers({
  schema: certificationInputSchema,
  decodeForm: decodeCertificationForm,
  entity: CERTIFICATION_ENTITY,
  cacheModule: "certifications",
  basePath: "/admin/certifications",
  publicPaths: ["/certifications"],
  getStore: () => createCertificationStore(),
  createItem: (actor, input) => createCertification(actor, input),
  updateItem: (actor, id, input) => updateCertification(actor, id, input),
})

export async function createCertificationAction(
  prev: CertificationFormState,
  formData: FormData
): Promise<CertificationFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateCertificationAction(
  prev: CertificationFormState,
  formData: FormData
): Promise<CertificationFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionCertificationAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkCertificationAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteCertificationAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderCertificationsAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
