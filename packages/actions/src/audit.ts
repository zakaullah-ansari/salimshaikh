"use server"

import { entityIdInputSchema, type ActionResult } from "@workspace/schemas"
import {
  getAuditLogEntryForAdmin,
  type AuditEntryDetail,
} from "@workspace/services"
import { getActionContext, requireAdmin, toActionFailure } from "./_server"

/**
 * Read-only audit entry lookup for the `/admin/audit` inspector. Full diffs,
 * IP, and user agent never ship in list payloads; each open re-checks the
 * rotating admin session and re-redacts sensitive keys server-side.
 */
export async function getAuditLogEntryAction(
  rawId: string
): Promise<ActionResult<AuditEntryDetail | null>> {
  const context = await getActionContext()
  try {
    const actor = await requireAdmin()
    const { id } = entityIdInputSchema.parse({ id: rawId })
    const entry = await getAuditLogEntryForAdmin(actor, id)
    return { ok: true, data: entry }
  } catch (error) {
    return toActionFailure(error, context)
  }
}
