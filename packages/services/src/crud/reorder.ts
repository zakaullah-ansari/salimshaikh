import type { Actor } from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"

export interface ReorderEntry {
  id: string
  order: number
}

/**
 * Validates that every submitted id belongs to `allowedIds` (non-deleted rows
 * of THIS module — prevents cross-module order tampering), rejects duplicates,
 * and compacts positions into dense 0..n-1 values with stable tie-breaking.
 */
export function normalizeReorderItems(
  allowedIds: readonly string[],
  items: readonly ReorderEntry[]
): ReorderEntry[] {
  if (items.length === 0) {
    throw new ServiceError("VALIDATION", "No items supplied for reordering.")
  }

  const allowed = new Set(allowedIds)
  const seen = new Set<string>()

  for (const item of items) {
    if (seen.has(item.id)) {
      throw new ServiceError("VALIDATION", "Duplicate item in reorder request.")
    }
    if (!allowed.has(item.id)) {
      throw new ServiceError(
        "NOT_FOUND",
        "One or more items no longer exist. Refresh and try again."
      )
    }
    if (!Number.isInteger(item.order) || item.order < 0) {
      throw new ServiceError(
        "VALIDATION",
        "Order must be a non-negative integer."
      )
    }
    seen.add(item.id)
  }

  return items
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .map(({ id }, order) => ({ id, order }))
}

export interface ReorderRepo<TRow> {
  listActiveIds(): Promise<string[]>
  /** Runs all updates atomically; never hold network calls inside. */
  applyOrders(ordered: readonly ReorderEntry[]): Promise<TRow[]>
}

export async function runReorder<TRow>(
  actor: Actor | null | undefined,
  items: readonly ReorderEntry[],
  repo: ReorderRepo<TRow>
): Promise<{ changed: boolean; items: TRow[]; ordered: ReorderEntry[] }> {
  assertAdmin(actor)
  const allowedIds = await repo.listActiveIds()
  const ordered = normalizeReorderItems(allowedIds, items)

  const submittedSet = new Set(ordered.map((item) => item.id))
  const currentSequence = allowedIds.filter((id) => submittedSet.has(id))
  const changed = ordered.some(
    (item, index) => currentSequence[index] !== item.id
  )

  if (!changed) {
    return { changed: false, items: [], ordered }
  }

  const updated = await repo.applyOrders(ordered)
  return { changed: true, items: updated, ordered }
}
