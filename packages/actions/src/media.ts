"use server"

import {
  CACHE_TAGS,
  confirmUploadInputSchema,
  entityIdInputSchema,
  hardDeleteMediaInputSchema,
  mediaPickerQuerySchema,
  mediaPickerResultSchema,
  presignUploadInputSchema,
  updateMediaInputSchema,
  uuidSchema,
  type ActionResult,
  type ConfirmUploadInput,
  type ConfirmUploadOutcome,
  type EntityIdInput,
  type HardDeleteMediaInput,
  type MediaAsset,
  type MediaPickerItem,
  type MediaPickerQuery,
  type MediaPickerResult,
  type PresignUploadInput,
  type PresignUploadResult,
  type UpdateMediaInput,
} from "@workspace/schemas"
import {
  MEDIA_ENTITY,
  confirmMediaUpload,
  getMediaSummaryForAdmin,
  listMediaForPicker,
  permanentlyDeleteMedia,
  presignMediaUpload,
  restoreMedia,
  trashMedia,
  updateMediaMetadata,
  type PermanentMediaDeleteOutcome,
} from "@workspace/services"
import {
  getActionContext,
  requireAdmin,
  runAdminMutation,
  toActionFailure,
} from "./_server"
import { getMediaStorageDeps } from "./_server/media-runtime"

const MEDIA_ADMIN_PATHS = [
  "/admin/media",
  "/admin/audit",
  "/",
  // Media-backed public surfaces (covers, certificates, default OG payload).
  "/articles",
  { path: "/articles/[slug]", type: "page" },
  "/blogs",
  { path: "/blogs/[slug]", type: "page" },
  "/certifications",
] as const
/** Editing/trashing media can change alt text or availability on public pages. */
const MEDIA_DEPENDENT_TAGS = [
  CACHE_TAGS.media,
  CACHE_TAGS.home,
  CACHE_TAGS.profile,
  CACHE_TAGS.settings,
  CACHE_TAGS.articles,
  CACHE_TAGS.blogs,
  CACHE_TAGS.certifications,
] as const

/** Step 1 of direct-to-R2 upload: local SigV4 presign + HMAC grant (no DB write). */
export async function presignMediaUploadAction(
  input: PresignUploadInput
): Promise<ActionResult<PresignUploadResult>> {
  const context = await getActionContext()
  try {
    const actor = await requireAdmin()
    const data = await presignMediaUpload(actor, input, getMediaStorageDeps())
    return { ok: true, data }
  } catch (error) {
    return toActionFailure(error, context)
  }
}

/**
 * Step 2: verifies grant + actor + expiry + stored size/Content-Type/magic bytes,
 * then records the Media row. Audits `UPLOAD` only on first insert (idempotent
 * retries skip tag churn and duplicate audit rows).
 */
export async function confirmMediaUploadAction(
  input: ConfirmUploadInput
): Promise<ActionResult<ConfirmUploadOutcome>> {
  return runAdminMutation<ConfirmUploadInput, ConfirmUploadOutcome>(input, {
    schema: confirmUploadInputSchema,
    entity: MEDIA_ENTITY,
    action: "UPLOAD",
    cacheModule: "media",
    revalidatePaths: MEDIA_ADMIN_PATHS,
    shouldCommitEffects: (outcome) => !outcome.idempotent,
    getEntityId: (outcome) => outcome.asset.id,
    getDiff: (outcome) => ({
      before: null,
      after: {
        id: outcome.asset.id,
        filename: outcome.asset.filename,
        mime: outcome.asset.mime,
        size: outcome.asset.size,
        alt: outcome.asset.alt,
      },
    }),
    run: ({ actor, input: parsed }) =>
      confirmMediaUpload(actor, parsed, getMediaStorageDeps()),
  })
}

/** Same-origin visual picker search (never exposes storage keys/checksums). */
export async function searchMediaPickerAction(
  query: MediaPickerQuery
): Promise<ActionResult<MediaPickerResult>> {
  const context = await getActionContext()
  try {
    const actor = await requireAdmin()
    const parsed = mediaPickerQuerySchema.parse(query ?? {})
    const result = await listMediaForPicker(actor, parsed)
    return { ok: true, data: mediaPickerResultSchema.parse(result) }
  } catch (error) {
    return toActionFailure(error, context)
  }
}

export type MediaSummary = MediaPickerItem & {
  updatedAt: string
  referenceCount: number
}

/** Resolves an already-linked FK into a thumbnail / filename card for form fields. */
export async function getMediaSummaryAction(
  id: string
): Promise<MediaSummary | null> {
  try {
    const actor = await requireAdmin()
    const parsed = uuidSchema.safeParse(id)
    if (!parsed.success) return null
    const found = await getMediaSummaryForAdmin(actor, parsed.data)
    if (!found) return null
    return {
      id: found.id,
      filename: found.filename,
      url: found.url,
      mime: found.mime,
      size: found.size,
      width: found.width,
      height: found.height,
      alt: found.alt,
      inUse: found.inUse,
      updatedAt: found.updatedAt.toISOString(),
      referenceCount: found.referenceCount,
    }
  } catch {
    return null
  }
}

export type MediaUpdateOutcome = { before: MediaAsset; after: MediaAsset }
export type MediaLifecycleOutcome = {
  before: MediaAsset
  after: MediaAsset
  changed: boolean
}

export async function updateMediaMetadataAction(
  input: UpdateMediaInput
): Promise<ActionResult<MediaUpdateOutcome>> {
  return runAdminMutation<UpdateMediaInput, MediaUpdateOutcome>(input, {
    schema: updateMediaInputSchema,
    entity: MEDIA_ENTITY,
    action: "UPDATE",
    cacheModule: "media",
    tags: MEDIA_DEPENDENT_TAGS,
    revalidatePaths: MEDIA_ADMIN_PATHS,
    getEntityId: (_outcome, parsed) => parsed.id,
    getDiff: (outcome) => ({
      before: {
        alt: outcome.before.alt,
        filename: outcome.before.filename,
      },
      after: { alt: outcome.after.alt, filename: outcome.after.filename },
    }),
    run: ({ actor, input: parsed }) => updateMediaMetadata(actor, parsed),
  })
}

/** Reference-aware move to trash (blocked while any owner — even archived — links it). */
export async function trashMediaAction(
  input: EntityIdInput
): Promise<ActionResult<MediaLifecycleOutcome>> {
  return runAdminMutation<EntityIdInput, MediaLifecycleOutcome>(input, {
    schema: entityIdInputSchema,
    entity: MEDIA_ENTITY,
    action: "ARCHIVE",
    cacheModule: "media",
    tags: MEDIA_DEPENDENT_TAGS,
    revalidatePaths: MEDIA_ADMIN_PATHS,
    shouldCommitEffects: (outcome) => outcome.changed,
    getEntityId: (_outcome, parsed) => parsed.id,
    getDiff: (outcome) => ({
      before: { deletedAt: outcome.before.deletedAt },
      after: { deletedAt: outcome.after.deletedAt },
    }),
    run: ({ actor, input: parsed }) => trashMedia(actor, parsed),
  })
}

export async function restoreMediaAction(
  input: EntityIdInput
): Promise<ActionResult<MediaLifecycleOutcome>> {
  return runAdminMutation<EntityIdInput, MediaLifecycleOutcome>(input, {
    schema: entityIdInputSchema,
    entity: MEDIA_ENTITY,
    action: "RESTORE",
    cacheModule: "media",
    tags: MEDIA_DEPENDENT_TAGS,
    revalidatePaths: MEDIA_ADMIN_PATHS,
    shouldCommitEffects: (outcome) => outcome.changed,
    getEntityId: (_outcome, parsed) => parsed.id,
    getDiff: (outcome) => ({
      before: { deletedAt: outcome.before.deletedAt },
      after: { deletedAt: outcome.after.deletedAt },
    }),
    run: ({ actor, input: parsed }) => restoreMedia(actor, parsed),
  })
}

export async function hardDeleteMediaAction(
  input: HardDeleteMediaInput
): Promise<ActionResult<PermanentMediaDeleteOutcome>> {
  return runAdminMutation<HardDeleteMediaInput, PermanentMediaDeleteOutcome>(
    input,
    {
      schema: hardDeleteMediaInputSchema,
      entity: MEDIA_ENTITY,
      action: "DELETE",
      cacheModule: "media",
      tags: MEDIA_DEPENDENT_TAGS,
      revalidatePaths: MEDIA_ADMIN_PATHS,
      getEntityId: (_outcome, parsed) => parsed.id,
      getDiff: (outcome) => ({
        before: {
          id: outcome.deleted.id,
          filename: outcome.deleted.filename,
          mime: outcome.deleted.mime,
          objectRemoved: outcome.objectRemoved,
        },
        after: null,
      }),
      run: async ({ actor, input: parsed, context }) => {
        const outcome = await permanentlyDeleteMedia(actor, parsed, {
          storage: getMediaStorageDeps().storage,
        })
        if (outcome.objectDeleteFailed) {
          context.logger.error(
            "media.orphan_object_delete_failed",
            new Error("R2 object delete failed after Media row removal"),
            { mediaId: outcome.deleted.id }
          )
        }
        return outcome
      },
    }
  )
}
