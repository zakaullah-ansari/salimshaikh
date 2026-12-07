import { randomUUID } from "node:crypto"
import {
  getPrisma,
  toMedia,
  type MediaRow,
  type PrismaClient,
} from "@workspace/db"
import {
  IMAGE_MIME_TYPES,
  allowedUploadMimeSchema,
  MIME_PRIMARY_EXTENSION,
  RESUME_MIME_TYPE,
  entityIdInputSchema,
  extensionsForMime,
  filenameMatchesMime,
  filenameStem,
  hardDeleteMediaInputSchema,
  mediaPickerQuerySchema,
  parseMediaListSearchParams,
  presignUploadInputSchema,
  sniffMediaMime,
  updateMediaInputSchema,
  uuidSchema,
  type Actor,
  type AllowedUploadMime,
  type ConfirmUploadInput,
  type ConfirmUploadOutcome,
  type MediaAsset,
  type MediaListItem,
  type MediaListQuery,
  type MediaPickerItem,
  type MediaPickerResult,
  type MediaReference,
  type PresignUploadResult,
  type SearchParamsInput,
  type Status,
} from "@workspace/schemas"
import { confirmUploadInputSchema } from "@workspace/schemas"
import { ServiceError, assertAdmin } from "../errors"
import { systemClock, type Clock } from "../ports"
import { paginateWindow, toPaginated } from "../crud/pagination"
import { mapPrismaWriteError } from "../crud/prisma-errors"
import type { ObjectStoragePort } from "./storage-port"
import { signUploadGrant, verifyUploadGrant } from "./upload-grant"

export const MEDIA_ENTITY = "Media"
export const UPLOAD_GRANT_TTL_SECONDS = 600 // 10 minutes

export type MediaDbClient = Pick<
  PrismaClient,
  "media" | "profile" | "settings" | "article" | "blog" | "certification"
>

export interface MediaStorageDeps {
  storage: ObjectStoragePort | null
  /** `SESSION_SECRET` (signs stateless upload grants). */
  grantSecret: string
  /** Validated `R2_PUBLIC_URL`, or null when R2 is not configured. */
  publicBaseUrl: string | null
  /** Variable NAMES only (never values) for actionable UI-safe errors. */
  missingKeys?: readonly string[]
}

export interface MediaCounts {
  active: number
  trash: number
  images: number
  resumes: number
  inUse: number
}

export interface AdminMediaListResult {
  query: MediaListQuery
  result: ReturnType<typeof toPaginated<MediaListItem>>
  counts: MediaCounts
  outOfRange: boolean
}

export function nextTimestamp(previous: Date | null, now: Date): Date {
  return previous && now.getTime() <= previous.getTime()
    ? new Date(previous.getTime() + 1)
    : now
}

export function buildUploadKey(
  mime: AllowedUploadMime,
  now: Date,
  id: string = randomUUID()
): string {
  const uuid = uuidSchema.parse(id).toLowerCase()
  return `uploads/${now.getUTCFullYear()}/${uuid}.${MIME_PRIMARY_EXTENSION[mime]}`
}

/** Public URL only ever accepts HTTPS (or loopback HTTP for local dev/E2E). */
export function buildPublicMediaUrl(baseUrl: string, key: string): string {
  const parsed = new URL(baseUrl)
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    parsed.hostname
  )
  if (
    parsed.protocol !== "https:" &&
    !(parsed.protocol === "http:" && isLoopback)
  ) {
    throw new ServiceError(
      "CONFLICT",
      "R2_PUBLIC_URL must use https:// (http:// is allowed only on localhost)."
    )
  }
  const basePath = parsed.pathname.replace(/\/+$/, "")
  const segments = key.split("/").map(encodeURIComponent).join("/")
  return `${parsed.origin}${basePath}/${segments}`
}

function normalizeContentType(value: string | null): string {
  return (value ?? "").split(";")[0]!.trim().toLowerCase()
}

function storageNotConfigured(missingKeys?: readonly string[]): ServiceError {
  const detail =
    missingKeys && missingKeys.length > 0
      ? `Check: ${missingKeys.join(", ")}.`
      : "Check the Cloudflare R2 environment variables (format or bucket name may be invalid)."
  return new ServiceError(
    "CONFLICT",
    `Media storage is not configured yet, so uploads are disabled. ${detail}`
  )
}

// ── References ──────────────────────────────────────────────────────────────
type RefField = MediaReference["field"]

interface RawReference {
  mediaId: string
  reference: MediaReference
}

export async function findMediaReferences(
  db: MediaDbClient,
  mediaIds: readonly string[]
): Promise<Map<string, MediaReference[]>> {
  const map = new Map<string, MediaReference[]>()
  const ids = [...new Set(mediaIds)]
  if (ids.length === 0) return map
  const inIds = { in: ids }

  const [profiles, settingsRows, articles, blogs, certifications] =
    await Promise.all([
      db.profile.findMany({
        where: {
          OR: [{ avatarMediaId: inIds }, { resumeMediaId: inIds }],
        },
        select: {
          key: true,
          status: true,
          deletedAt: true,
          avatarMediaId: true,
          resumeMediaId: true,
        },
      }),
      db.settings.findMany({
        where: { ogImageMediaId: inIds },
        select: {
          key: true,
          status: true,
          deletedAt: true,
          ogImageMediaId: true,
        },
      }),
      db.article.findMany({
        where: { coverMediaId: inIds },
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
          coverMediaId: true,
        },
      }),
      db.blog.findMany({
        where: { coverMediaId: inIds },
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
          coverMediaId: true,
        },
      }),
      db.certification.findMany({
        where: { mediaId: inIds },
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
          mediaId: true,
        },
      }),
    ])

  const raw: RawReference[] = []
  const add = (
    mediaId: string | null,
    reference: Omit<MediaReference, "field"> & { field: RefField }
  ) => {
    if (mediaId) raw.push({ mediaId, reference })
  }

  for (const row of profiles) {
    const base = {
      entity: "Profile" as const,
      entityId: row.key,
      adminHref: "/admin/profile",
      status: row.status as Status,
      ownerDeleted: row.deletedAt !== null,
    }
    add(row.avatarMediaId, {
      ...base,
      field: "avatarMediaId",
      label: "Profile · Portrait image",
    })
    add(row.resumeMediaId, {
      ...base,
      field: "resumeMediaId",
      label: "Profile · Resume / CV",
    })
  }
  for (const row of settingsRows) {
    add(row.ogImageMediaId, {
      entity: "Settings",
      entityId: row.key,
      field: "ogImageMediaId",
      label: "SEO & settings · Open Graph image",
      adminHref: "/admin/settings",
      status: row.status as Status,
      ownerDeleted: row.deletedAt !== null,
    })
  }
  for (const row of articles) {
    add(row.coverMediaId, {
      entity: "Article",
      entityId: row.id,
      field: "coverMediaId",
      label: `Article · ${row.title}`,
      adminHref: `/admin/articles/${row.id}/edit`,
      status: row.status as Status,
      ownerDeleted: row.deletedAt !== null,
    })
  }
  for (const row of blogs) {
    add(row.coverMediaId, {
      entity: "Blog",
      entityId: row.id,
      field: "coverMediaId",
      label: `Blog · ${row.title}`,
      adminHref: `/admin/blogs/${row.id}/edit`,
      status: row.status as Status,
      ownerDeleted: row.deletedAt !== null,
    })
  }
  for (const row of certifications) {
    add(row.mediaId, {
      entity: "Certification",
      entityId: row.id,
      field: "mediaId",
      label: `Certification · ${row.title}`,
      adminHref: `/admin/certifications/${row.id}/edit`,
      status: row.status as Status,
      ownerDeleted: row.deletedAt !== null,
    })
  }

  for (const { mediaId, reference } of raw) {
    if (!ids.includes(mediaId)) continue
    const list = map.get(mediaId) ?? []
    list.push(reference)
    map.set(mediaId, list)
  }
  return map
}

function assertNoReferences(
  refs: readonly MediaReference[],
  action: "move to trash" | "permanently delete"
): void {
  if (refs.length === 0) return
  const first = refs[0]!
  const more = refs.length > 1 ? ` and ${refs.length - 1} more` : ""
  throw new ServiceError(
    "CONFLICT",
    `Cannot ${action}: used by ${first.label}${more}. Unlink it from those items first.`
  )
}

function toPickerItem(row: MediaRow, inUse: boolean): MediaPickerItem {
  const asset = toMedia(row)
  return {
    id: asset.id,
    filename: asset.filename,
    url: asset.url,
    mime: asset.mime,
    size: asset.size,
    width: asset.width,
    height: asset.height,
    alt: asset.alt,
    inUse,
  }
}

// ── Upload: presign + verified confirm ─────────────────────────────────────
export async function presignMediaUpload(
  actor: Actor | null | undefined,
  rawInput: unknown,
  deps: MediaStorageDeps & {
    clock?: Clock
    createId?: () => string
    ttlSeconds?: number
  }
): Promise<PresignUploadResult> {
  assertAdmin(actor)
  if (!deps.storage || !deps.publicBaseUrl)
    throw storageNotConfigured(deps.missingKeys)
  const input = presignUploadInputSchema.parse(rawInput)
  const clock = deps.clock ?? systemClock
  const now = clock.now()
  const ttl = deps.ttlSeconds ?? UPLOAD_GRANT_TTL_SECONDS
  const key = buildUploadKey(input.mime, now, deps.createId?.())
  const publicUrl = buildPublicMediaUrl(deps.publicBaseUrl, key)

  const signed = await deps.storage.presignPut({
    key,
    mime: input.mime,
    size: input.size,
    expiresInSeconds: ttl,
  })
  const exp = Math.min(now.getTime() + ttl * 1000, signed.expiresAt.getTime())
  const grant = signUploadGrant(
    {
      v: 1,
      key,
      filename: input.filename,
      mime: input.mime,
      size: input.size,
      kind: input.kind,
      alt: input.alt,
      actorId: actor.id,
      exp,
    },
    deps.grantSecret
  )

  return {
    key,
    uploadUrl: signed.url,
    headers: { "content-type": input.mime, ...signed.headers },
    grant,
    publicUrl,
    expiresAt: new Date(exp).toISOString(),
  }
}

export async function confirmMediaUpload(
  actor: Actor | null | undefined,
  rawInput: unknown,
  deps: MediaStorageDeps & {
    db?: MediaDbClient
    clock?: Clock
  }
): Promise<ConfirmUploadOutcome> {
  assertAdmin(actor)
  if (!deps.storage || !deps.publicBaseUrl)
    throw storageNotConfigured(deps.missingKeys)
  const db = deps.db ?? getPrisma()
  const clock = deps.clock ?? systemClock
  const now = clock.now()
  const input: ConfirmUploadInput = confirmUploadInputSchema.parse(rawInput)

  const verified = verifyUploadGrant(input.grant, deps.grantSecret, now)
  if (!verified.ok) {
    throw new ServiceError(
      "VALIDATION",
      verified.reason === "expired"
        ? "This upload session expired. Upload the file again."
        : "Invalid upload session. Start the upload again."
    )
  }
  const grant = verified.payload
  if (grant.actorId !== actor.id) {
    throw new ServiceError(
      "FORBIDDEN",
      "This upload session belongs to a different administrator."
    )
  }
  if (
    grant.key !== input.key ||
    grant.mime !== input.expectedMime ||
    grant.kind !== input.kind ||
    !keyMatchesMime(grant.key, grant.mime)
  ) {
    throw new ServiceError(
      "VALIDATION",
      "Upload confirmation does not match its upload session. Upload again."
    )
  }

  const existing = await db.media.findUnique({ where: { key: grant.key } })
  if (existing) {
    if (
      existing.deletedAt === null &&
      existing.uploadedById === actor.id &&
      allowedUploadMimeSchema.safeParse(existing.mime).data === grant.mime &&
      existing.size === grant.size
    ) {
      return { asset: toMedia(existing), idempotent: true }
    }
    throw new ServiceError(
      "CONFLICT",
      "This upload key is already recorded in the media library."
    )
  }

  const head = await deps.storage.inspectObject(grant.key)
  if (!head) {
    throw new ServiceError(
      "VALIDATION",
      "The uploaded file is not visible in storage yet. Wait a moment and retry."
    )
  }
  if (head.size !== grant.size) {
    throw new ServiceError(
      "VALIDATION",
      "Uploaded byte size does not match the approved upload. Upload again."
    )
  }
  if (normalizeContentType(head.contentType) !== grant.mime) {
    throw new ServiceError(
      "VALIDATION",
      `Stored Content-Type must be ${grant.mime}. Upload again.`
    )
  }
  if (!head.magic || sniffMediaMime(head.magic) !== grant.mime) {
    throw new ServiceError(
      "VALIDATION",
      "File contents do not match the declared image/PDF type."
    )
  }
  if (
    input.checksum &&
    head.checksumSha256 &&
    normalizeSha256Header(head.checksumSha256) !== input.checksum
  ) {
    throw new ServiceError(
      "VALIDATION",
      "Storage checksum does not match the uploaded file."
    )
  }

  const alt = (
    input.alt.trim() ||
    grant.alt.trim() ||
    (grant.kind === "resume" ? filenameStem(grant.filename) : "")
  ).slice(0, 300)
  if (!alt) {
    throw new ServiceError(
      "VALIDATION",
      "Add alt text describing this image.",
      {
        fieldErrors: { alt: ["Add alt text describing this image"] },
      }
    )
  }

  const data = {
    filename: grant.filename,
    key: grant.key,
    mime: grant.mime,
    size: head.size,
    url: buildPublicMediaUrl(deps.publicBaseUrl, grant.key),
    width: grant.kind === "image" ? (input.width ?? null) : null,
    height: grant.kind === "image" ? (input.height ?? null) : null,
    alt,
    checksum: input.checksum ?? null,
    uploadedById: actor.id,
    createdAt: now,
    updatedAt: now,
  }

  try {
    const created = await db.media.create({ data })
    return { asset: toMedia(created), idempotent: false }
  } catch (error) {
    mapPrismaWriteError(error, {
      entityLabel: "media item",
      uniqueMessages: {
        key: "This upload is already recorded in the media library.",
      },
    })
  }
}

function keyMatchesMime(key: string, mime: AllowedUploadMime): boolean {
  const ext = key.split(".").pop() ?? ""
  return (extensionsForMime(mime) as readonly string[]).includes(ext)
}

function normalizeSha256Header(value: string): string {
  const trimmed = value.trim()
  if (/^[0-9a-f]{64}$/i.test(trimmed)) return trimmed.toLowerCase()
  try {
    return Buffer.from(trimmed, "base64").toString("hex")
  } catch {
    return ""
  }
}

// ── Admin list / picker / detail ────────────────────────────────────────────
function kindWhere(kind: MediaListQuery["kind"]): Record<string, unknown> {
  if (kind === "image") return { mime: { in: [...IMAGE_MIME_TYPES] } }
  if (kind === "resume") return { mime: RESUME_MIME_TYPE }
  return {}
}

export async function listAdminMedia(
  actor: Actor | null | undefined,
  rawParams: SearchParamsInput = {},
  db: MediaDbClient = getPrisma()
): Promise<AdminMediaListResult> {
  assertAdmin(actor)
  const query = parseMediaListSearchParams(rawParams)
  const isTrash = query.view === "trash"
  const where: Record<string, unknown> = {
    deletedAt: isTrash ? { not: null } : null,
    ...kindWhere(query.kind),
  }
  if (query.q) {
    where.OR = [
      { filename: { contains: query.q, mode: "insensitive" } },
      { alt: { contains: query.q, mode: "insensitive" } },
    ]
  }

  const [total, active, trash, images, resumes, activeRows] = await Promise.all(
    [
      db.media.count({ where }),
      db.media.count({ where: { deletedAt: null } }),
      db.media.count({ where: { deletedAt: { not: null } } }),
      db.media.count({
        where: { deletedAt: null, mime: { in: [...IMAGE_MIME_TYPES] } },
      }),
      db.media.count({ where: { deletedAt: null, mime: RESUME_MIME_TYPE } }),
      db.media.findMany({
        where: { deletedAt: null },
        select: { id: true },
      }),
    ]
  )

  const refMap = await findMediaReferences(
    db,
    activeRows.map((row) => row.id)
  )
  const inUse = [...refMap.values()].filter((refs) => refs.length > 0).length
  const window = paginateWindow(query.page, query.pageSize, total)
  const rows = window.outOfRange
    ? []
    : await db.media.findMany({
        where,
        orderBy: [
          isTrash ? { deletedAt: "desc" } : { createdAt: "desc" },
          { id: "asc" },
        ],
        skip: window.skip,
        take: window.take,
      })
  const pageIds = rows.map((row) => row.id)
  const missingRefIds = pageIds.filter((id) => !refMap.has(id))
  if (missingRefIds.length > 0) {
    const extra = await findMediaReferences(db, missingRefIds)
    for (const [id, refs] of extra) refMap.set(id, refs)
  }

  const items: MediaListItem[] = rows.map((row) => ({
    ...toMedia(row),
    references: refMap.get(row.id) ?? [],
  }))

  return {
    query,
    result: toPaginated(items, total, query.page, query.pageSize),
    counts: { active, trash, images, resumes, inUse },
    outOfRange: window.outOfRange,
  }
}

export async function listMediaForPicker(
  actor: Actor | null | undefined,
  rawQuery: unknown,
  db: MediaDbClient = getPrisma()
): Promise<MediaPickerResult> {
  assertAdmin(actor)
  const query = mediaPickerQuerySchema.parse(rawQuery ?? {})
  const where: Record<string, unknown> = {
    deletedAt: null,
    ...(query.kind === "image"
      ? { mime: { in: [...IMAGE_MIME_TYPES] } }
      : query.kind === "resume"
        ? { mime: RESUME_MIME_TYPE }
        : {}),
  }
  if (query.q) {
    where.OR = [
      { filename: { contains: query.q, mode: "insensitive" } },
      { alt: { contains: query.q, mode: "insensitive" } },
    ]
  }
  const [total, rows] = await Promise.all([
    db.media.count({ where }),
    db.media.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: query.limit,
    }),
  ])
  const refs = await findMediaReferences(
    db,
    rows.map((row) => row.id)
  )
  return {
    items: rows.map((row) =>
      toPickerItem(row, (refs.get(row.id)?.length ?? 0) > 0)
    ),
    total,
  }
}

export async function getMediaSummaryForAdmin(
  actor: Actor | null | undefined,
  rawId: unknown,
  db: MediaDbClient = getPrisma()
): Promise<
  (MediaPickerItem & { updatedAt: Date; referenceCount: number }) | null
> {
  assertAdmin(actor)
  const parsed = uuidSchema.safeParse(rawId)
  if (!parsed.success) return null
  const row = await db.media.findFirst({
    where: { id: parsed.data, deletedAt: null },
  })
  if (!row) return null
  const refs = await findMediaReferences(db, [row.id])
  const list = refs.get(row.id) ?? []
  return {
    ...toPickerItem(row, list.length > 0),
    updatedAt: row.updatedAt,
    referenceCount: list.length,
  }
}

// ── Metadata update / trash / restore / permanent delete ────────────────────
export async function updateMediaMetadata(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: MediaDbClient = getPrisma(),
  clock: Clock = systemClock
): Promise<{ before: MediaAsset; after: MediaAsset }> {
  assertAdmin(actor)
  const input = updateMediaInputSchema.parse(rawInput)
  const existing = await db.media.findFirst({
    where: { id: input.id, deletedAt: null },
  })
  if (!existing) throw new ServiceError("NOT_FOUND", "Media item not found.")

  const parsedMime = allowedUploadMimeSchema.safeParse(existing.mime)
  if (!parsedMime.success) {
    throw new ServiceError("CONFLICT", "Unsupported stored media type.")
  }
  const storedMime = parsedMime.data
  if (!filenameMatchesMime(input.filename, storedMime)) {
    const allowed = extensionsForMime(storedMime)
      .map((ext) => `.${ext}`)
      .join(" or ")
    throw new ServiceError(
      "VALIDATION",
      `Keep the ${allowed} extension for ${storedMime}.`,
      {
        fieldErrors: {
          filename: [`Keep the ${allowed} extension to match ${storedMime}.`],
        },
      }
    )
  }

  const revision = input.expectedUpdatedAt?.trim()
  if (revision && existing.updatedAt.getTime() !== Date.parse(revision)) {
    throw new ServiceError(
      "CONFLICT",
      "This media item changed in another tab. Reload and try again."
    )
  }

  const now = nextTimestamp(existing.updatedAt, clock.now())
  const { count } = await db.media.updateMany({
    where: {
      id: existing.id,
      deletedAt: null,
      ...(revision ? { updatedAt: existing.updatedAt } : {}),
    },
    data: { alt: input.alt, filename: input.filename, updatedAt: now },
  })
  if (count === 0) {
    throw new ServiceError(
      "CONFLICT",
      "This media item changed in another tab. Reload and try again."
    )
  }
  const updated = await db.media.findUnique({ where: { id: existing.id } })
  if (!updated) throw new ServiceError("NOT_FOUND", "Media item not found.")
  return { before: toMedia(existing), after: toMedia(updated) }
}

export async function trashMedia(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: MediaDbClient = getPrisma(),
  clock: Clock = systemClock
): Promise<{ before: MediaAsset; after: MediaAsset; changed: boolean }> {
  assertAdmin(actor)
  const { id } = entityIdInputSchema.parse(rawInput)
  const existing = await db.media.findUnique({ where: { id } })
  if (!existing || existing.deletedAt !== null) {
    throw new ServiceError("NOT_FOUND", "Media item not found.")
  }
  const refs = await findMediaReferences(db, [id])
  assertNoReferences(refs.get(id) ?? [], "move to trash")

  const now = nextTimestamp(existing.updatedAt, clock.now())
  const { count } = await db.media.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: now, updatedAt: now },
  })
  if (count === 0) {
    throw new ServiceError(
      "CONFLICT",
      "This media item changed in another tab. Refresh and try again."
    )
  }
  const updated = await db.media.findUnique({ where: { id } })
  if (!updated) throw new ServiceError("NOT_FOUND", "Media item not found.")
  return { before: toMedia(existing), after: toMedia(updated), changed: true }
}

export async function restoreMedia(
  actor: Actor | null | undefined,
  rawInput: unknown,
  db: MediaDbClient = getPrisma(),
  clock: Clock = systemClock
): Promise<{ before: MediaAsset; after: MediaAsset; changed: boolean }> {
  assertAdmin(actor)
  const { id } = entityIdInputSchema.parse(rawInput)
  const existing = await db.media.findUnique({ where: { id } })
  if (!existing) throw new ServiceError("NOT_FOUND", "Media item not found.")
  if (existing.deletedAt === null) {
    const asset = toMedia(existing)
    return { before: asset, after: asset, changed: false }
  }

  const now = nextTimestamp(existing.updatedAt, clock.now())
  const { count } = await db.media.updateMany({
    where: { id, deletedAt: existing.deletedAt },
    data: { deletedAt: null, updatedAt: now },
  })
  if (count === 0) {
    throw new ServiceError(
      "CONFLICT",
      "This media item changed in another tab. Refresh and try again."
    )
  }
  const updated = await db.media.findUnique({ where: { id } })
  if (!updated) throw new ServiceError("NOT_FOUND", "Media item not found.")
  return { before: toMedia(existing), after: toMedia(updated), changed: true }
}

export interface PermanentMediaDeleteOutcome {
  deleted: MediaAsset
  objectRemoved: boolean
  objectDeleteFailed: boolean
}

/**
 * Deletes the DB row FIRST (atomic FK `Restrict` guarantees zero references),
 * then removes the R2 object best-effort. That ordering can never leave a live
 * library record pointing at a deleted object; a failed R2 cleanup only leaves
 * an unreferenced orphan and is reported via `objectDeleteFailed` for logging.
 */
export async function permanentlyDeleteMedia(
  actor: Actor | null | undefined,
  rawInput: unknown,
  deps: {
    db?: MediaDbClient
    storage?: ObjectStoragePort | null
  } = {}
): Promise<PermanentMediaDeleteOutcome> {
  assertAdmin(actor)
  const db = deps.db ?? getPrisma()
  const input = hardDeleteMediaInputSchema.parse(rawInput)
  const existing = await db.media.findUnique({ where: { id: input.id } })
  if (!existing) throw new ServiceError("NOT_FOUND", "Media item not found.")
  if (existing.deletedAt === null) {
    throw new ServiceError(
      "CONFLICT",
      "Move this file to trash before permanently deleting it."
    )
  }
  if (input.confirmFilename.trim() !== existing.filename.trim()) {
    const message =
      "The filename does not match. Type the exact filename to permanently delete."
    throw new ServiceError("VALIDATION", message, {
      fieldErrors: { confirmFilename: [message] },
    })
  }

  const refs = await findMediaReferences(db, [existing.id])
  assertNoReferences(refs.get(existing.id) ?? [], "permanently delete")

  try {
    await db.media.delete({ where: { id: existing.id } })
  } catch (error) {
    mapPrismaWriteError(error, {
      entityLabel: "media item",
      foreignKeyMessage:
        "This media item is still referenced and cannot be permanently deleted.",
    })
  }

  let objectRemoved = false
  let objectDeleteFailed = false
  if (deps.storage) {
    try {
      await deps.storage.deleteObject(existing.key)
      objectRemoved = true
    } catch {
      objectDeleteFailed = true
    }
  }

  return {
    deleted: toMedia(existing),
    objectRemoved,
    objectDeleteFailed,
  }
}
