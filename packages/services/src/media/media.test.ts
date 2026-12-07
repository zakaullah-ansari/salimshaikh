import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { MediaRow } from "@workspace/db"
import {
  EnvValidationError,
  MAX_IMAGE_BYTES,
  filenameMatchesMime,
  filenameStem,
  formatMediaBytes,
  parseMediaListSearchParams,
  parseR2Env,
  parseServerEnv,
  unconfiguredR2EnvKeys,
  presignUploadInputSchema,
  sniffMediaMime,
  type Actor,
  type MediaUploadGrantPayload,
} from "@workspace/schemas"
import {
  ServiceError,
  createMediaRefValidator,
  buildPublicMediaUrl,
  buildUploadKey,
  confirmMediaUpload,
  getMediaSummaryForAdmin,
  listAdminMedia,
  listMediaForPicker,
  permanentlyDeleteMedia,
  presignMediaUpload,
  presignS3PutUrl,
  restoreMedia,
  sigv4Encode,
  signS3Request,
  signUploadGrant,
  trashMedia,
  updateMediaMetadata,
  verifyUploadGrant,
  type MediaDbClient,
  type ObjectInspection,
  type ObjectStoragePort,
} from "@workspace/services"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const OTHER_ADMIN: Actor = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "other@example.com",
  role: "ADMIN",
}
const SECRET = "unit-test-session-secret-with-plenty-of-entropy-0123456789"
const T0 = new Date("2026-06-01T10:00:00.000Z")
const clock = { now: () => T0 }
const KEY_UUID = "33333333-3333-4333-8333-333333333333"
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48,
  0x44, 0x52,
])
const PDF_BYTES = new TextEncoder().encode(
  "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n"
)

async function expectCode(
  promise: Promise<unknown>,
  code: ServiceError["code"]
): Promise<ServiceError> {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).code).toBe(code)
    return error as ServiceError
  }
  throw new Error(`Expected ServiceError ${code}`)
}

// ── Schema / magic-byte sniffer ─────────────────────────────────────────────
describe("media schemas & magic-byte sniffer", () => {
  it("detects supported signatures from leading bytes and rejects spoofed types", () => {
    expect(sniffMediaMime([0xff, 0xd8, 0xff, 0xe0])).toBe("image/jpeg")
    expect(sniffMediaMime(PNG_BYTES)).toBe("image/png")
    expect(
      sniffMediaMime(new TextEncoder().encode("RIFF\x24\x00\x00\x00WEBPVP8 "))
    ).toBe("image/webp")
    expect(
      sniffMediaMime(
        Uint8Array.from([
          0,
          0,
          0,
          0x18,
          ...new TextEncoder().encode("ftypavif"),
        ])
      )
    ).toBe("image/avif")
    expect(
      sniffMediaMime(
        Uint8Array.from([
          0,
          0,
          0,
          0x20,
          ...new TextEncoder().encode("ftypmif1\x00\x00\x00\x00mif1avif"),
        ])
      )
    ).toBe("image/avif")
    expect(sniffMediaMime(PDF_BYTES)).toBe("application/pdf")
    // Non-AVIF MP4 must not pass as AVIF.
    expect(
      sniffMediaMime(
        Uint8Array.from([
          0,
          0,
          0,
          0x18,
          ...new TextEncoder().encode("ftypisom"),
        ])
      )
    ).toBeNull()
    // HTML / script renamed to .png must never pass.
    expect(
      sniffMediaMime(new TextEncoder().encode("<script>alert(1)</script>"))
    ).toBeNull()
    expect(sniffMediaMime([])).toBeNull()
  })

  it("enforces extension ↔ MIME, kind rules, image alt text, and size / pixel caps", () => {
    expect(filenameMatchesMime("photo.JPEG", "image/jpeg")).toBe(true)
    expect(filenameMatchesMime("photo.png", "image/jpeg")).toBe(false)
    expect(filenameStem("salim-shaikh_cv.pdf")).toBe("salim shaikh cv")

    const badExt = presignUploadInputSchema.safeParse({
      filename: "resume.pdf",
      mime: "image/png",
      size: 1024,
      kind: "image",
      alt: "Portrait",
    })
    expect(badExt.success).toBe(false)

    const noAlt = presignUploadInputSchema.safeParse({
      filename: "avatar.png",
      mime: "image/png",
      size: 1024,
      kind: "image",
      alt: "   ",
    })
    expect(noAlt.success).toBe(false)

    const tooBig = presignUploadInputSchema.safeParse({
      filename: "avatar.png",
      mime: "image/png",
      size: MAX_IMAGE_BYTES + 1,
      kind: "image",
      alt: "Portrait",
    })
    expect(tooBig.success).toBe(false)

    const traversal = presignUploadInputSchema.safeParse({
      filename: "../evil.png",
      mime: "image/png",
      size: 64,
      kind: "image",
      alt: "Portrait",
    })
    expect(traversal.success).toBe(false)

    const pdfAsResume = presignUploadInputSchema.safeParse({
      filename: "cv.pdf",
      mime: "application/pdf",
      size: 2048,
      kind: "resume",
    })
    expect(pdfAsResume.success).toBe(true)
  })

  it("parses media list search params fail-soft", () => {
    expect(
      parseMediaListSearchParams({ page: "nope", pageSize: "999", kind: "bad" })
    ).toEqual({ page: 1, pageSize: 48, kind: "all", view: "active", q: "" })
    expect(
      parseMediaListSearchParams({
        page: ["3", "9"],
        pageSize: "1",
        kind: "resume",
        view: "trash",
        q: "  cv ",
      })
    ).toEqual({ page: 3, pageSize: 6, kind: "resume", view: "trash", q: "cv" })
    expect(formatMediaBytes(512)).toBe("512 B")
    expect(formatMediaBytes(1536)).toBe("1.5 KB")
    expect(formatMediaBytes(5 * 1024 * 1024)).toBe("5.0 MB")
  })
})

describe("R2 environment helpers", () => {
  const validBase = {
    R2_ACCOUNT_ID: "acct-123",
    R2_ACCESS_KEY_ID: "access",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET: "portfolio-media",
    R2_PUBLIC_URL: "https://media.example.com",
  }

  it("reports missing and format-invalid variable NAMES only", () => {
    expect(unconfiguredR2EnvKeys({})).toEqual([
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET",
      "R2_PUBLIC_URL",
    ])
    expect(parseR2Env({})).toBeNull()
    expect(
      unconfiguredR2EnvKeys({ ...validBase, R2_PUBLIC_URL: "not-a-url" })
    ).toEqual(["R2_PUBLIC_URL"])
    expect(
      unconfiguredR2EnvKeys({ ...validBase, R2_BUCKET: "Bad_Bucket" })
    ).toEqual(["R2_BUCKET"])
    expect(
      unconfiguredR2EnvKeys({
        ...validBase,
        R2_ENDPOINT: "http://::bad",
      })
    ).toEqual(["R2_ENDPOINT"])
    expect(unconfiguredR2EnvKeys(validBase)).toEqual([])
    expect(
      parseR2Env({ ...validBase, R2_ENDPOINT: "http://127.0.0.1:18787" })
        ?.R2_ENDPOINT
    ).toBe("http://127.0.0.1:18787")
    const serialized = JSON.stringify(unconfiguredR2EnvKeys(validBase))
    expect(serialized).not.toContain("secret")
  })

  it("keeps core server env (login/CRUD) independent of R2 configuration", () => {
    const coreBase: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      DATABASE_URL: "postgres://localhost:5432/portfolio",
      DIRECT_URL: "postgres://localhost:5432/portfolio",
      SESSION_SECRET: "s".repeat(32),
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "token",
      NEXT_PUBLIC_SITE_URL: "https://salimshaikh.example",
    }

    // Unset, blank, or not-yet-valid R2 config must never block login or CRUD.
    const unset = parseServerEnv(coreBase)
    expect(unset.R2_ACCOUNT_ID).toBeUndefined()
    expect(unset.SESSION_SECRET).toBe("s".repeat(32))

    const blanks = parseServerEnv({
      ...coreBase,
      R2_ACCOUNT_ID: "",
      R2_PUBLIC_URL: "",
    })
    expect(blanks.R2_ACCOUNT_ID).toBeUndefined()
    expect(blanks.R2_PUBLIC_URL).toBeUndefined()

    const malformedSource: NodeJS.ProcessEnv = {
      ...coreBase,
      ...validBase,
      R2_PUBLIC_URL: "not-a-url",
      R2_SECRET_ACCESS_KEY: "super-secret-value-never-leak",
    }
    expect(() => parseServerEnv(malformedSource)).not.toThrow()
    expect(parseR2Env(malformedSource)).toBeNull()
    const named = unconfiguredR2EnvKeys(malformedSource)
    expect(named).toEqual(["R2_PUBLIC_URL"])
    expect(JSON.stringify(named)).not.toContain("not-a-url")
    expect(JSON.stringify(named)).not.toContain("super-secret-value-never-leak")

    // Core auth/session misconfiguration still fails fast with key names only.
    try {
      parseServerEnv({ ...coreBase, SESSION_SECRET: "short" })
      expect.unreachable("short SESSION_SECRET must fail core env validation")
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError)
      expect((error as EnvValidationError).issues.join(" ")).toContain(
        "SESSION_SECRET"
      )
    }
  })
})

// ── SigV4 ───────────────────────────────────────────────────────────────────
describe("AWS SigV4 signer", () => {
  it("matches AWS's published S3 GET Object (test.txt) example signature", () => {
    const signed = signS3Request({
      method: "GET",
      url: "https://examplebucket.s3.amazonaws.com/test.txt",
      now: new Date("2013-05-24T00:00:00.000Z"),
      credentials: {
        accessKeyId: "AKIAIOSFODNN7EXAMPLE",
        secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
        region: "us-east-1",
      },
      extraHeaders: { Range: "bytes=0-9" },
    })
    expect(signed.canonicalRequest).toBe(
      [
        "GET",
        "/test.txt",
        "",
        "host:examplebucket.s3.amazonaws.com",
        "range:bytes=0-9",
        "x-amz-content-sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "x-amz-date:20130524T000000Z",
        "",
        "host;range;x-amz-content-sha256;x-amz-date",
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      ].join("\n")
    )
    expect(signed.signature).toBe(
      "f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"
    )
    expect(signed.headers.authorization).toContain(
      "Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request"
    )
    expect(signed.headers).not.toHaveProperty("host")
    expect(signed.headers.range).toBe("bytes=0-9")
  })

  it("presigns PUT URLs with UNSIGNED-PAYLOAD, sorted query, and RFC 3986 encoding", () => {
    expect(sigv4Encode("a b~c!'()*")).toBe("a%20b~c%21%27%28%29%2A")
    const presigned = presignS3PutUrl({
      url: "https://acct.r2.cloudflarestorage.com/bucket/uploads/2026/id.png",
      now: T0,
      expiresInSeconds: 600,
      credentials: {
        accessKeyId: "r2-access",
        secretAccessKey: "r2-secret",
      },
    })
    const url = new URL(presigned.url)
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256")
    expect(url.searchParams.get("X-Amz-Credential")).toBe(
      "r2-access/20260601/auto/s3/aws4_request"
    )
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600")
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("host")
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/)
    expect(presigned.canonicalRequest).toContain("\nUNSIGNED-PAYLOAD")
    expect(presigned.expiresAt.toISOString()).toBe("2026-06-01T10:10:00.000Z")
    expect(presigned.url).not.toContain("r2-secret")
  })
})

describe("media ref kind acceptance", () => {
  it("allows images or PDFs for kind='any' (certifications) while keeping image/resume slots strict", async () => {
    const validate = createMediaRefValidator({
      media: {
        async findMany() {
          return [
            { id: KEY_UUID, mime: "image/png" },
            {
              id: "44444444-4444-4444-8444-444444444444",
              mime: "application/pdf",
            },
          ]
        },
      },
    })
    await expect(
      validate([
        { field: "mediaId", id: KEY_UUID, kind: "any" },
        {
          field: "mediaId",
          id: "44444444-4444-4444-8444-444444444444",
          kind: "any",
        },
      ])
    ).resolves.toBeUndefined()
    await expectCode(
      validate([
        {
          field: "coverMediaId",
          id: "44444444-4444-4444-8444-444444444444",
          kind: "image",
        },
      ]),
      "VALIDATION"
    )
    await expectCode(
      validate([{ field: "resumeMediaId", id: KEY_UUID, kind: "resume" }]),
      "VALIDATION"
    )
  })
})

// ── Upload grants ───────────────────────────────────────────────────────────
describe("upload grants", () => {
  const payload: MediaUploadGrantPayload = {
    v: 1,
    key: buildUploadKey("image/png", T0, KEY_UUID),
    filename: "portrait.png",
    mime: "image/png",
    size: PNG_BYTES.length,
    kind: "image",
    alt: "Salim Shaikh portrait",
    actorId: ADMIN.id,
    exp: T0.getTime() + 60_000,
  }

  it("builds deterministic key format and round-trips signed grants", () => {
    expect(payload.key).toBe(`uploads/2026/${KEY_UUID}.png`)
    const token = signUploadGrant(payload, SECRET)
    expect(verifyUploadGrant(token, SECRET, T0)).toEqual({
      ok: true,
      payload,
    })
    // Exact expiry instant is still valid; 1 ms later is expired.
    expect(verifyUploadGrant(token, SECRET, new Date(payload.exp)).ok).toBe(
      true
    )
    expect(verifyUploadGrant(token, SECRET, new Date(payload.exp + 1))).toEqual(
      { ok: false, reason: "expired" }
    )
  })

  it("rejects tampering, wrong secret, and malformed tokens", () => {
    const token = signUploadGrant(payload, SECRET)
    const [body, sig] = token.split(".")
    const alteredBody = `${body!.slice(0, -2)}aa.${sig}`
    expect(verifyUploadGrant(alteredBody, SECRET, T0)).toEqual({
      ok: false,
      reason: "signature",
    })
    expect(verifyUploadGrant(token, "wrong-secret", T0)).toEqual({
      ok: false,
      reason: "signature",
    })
    expect(verifyUploadGrant("garbage", SECRET, T0)).toEqual({
      ok: false,
      reason: "malformed",
    })
    const validMac = signUploadGrant(payload, SECRET).split(".")[1]!
    const badJson = `${Buffer.from("{not-json").toString("base64url")}.${validMac}`
    expect(verifyUploadGrant(badJson, SECRET, T0)).toEqual({
      ok: false,
      reason: "signature",
    })
  })
})

describe("public media URLs", () => {
  it("normalizes base path and requires HTTPS off-loopback", () => {
    expect(
      buildPublicMediaUrl(
        "https://cdn.example.com/media/",
        "uploads/2026/a b.png"
      )
    ).toBe("https://cdn.example.com/media/uploads/2026/a%20b.png")
    expect(
      buildPublicMediaUrl("http://127.0.0.1:8787/pub", "uploads/2026/x.pdf")
    ).toBe("http://127.0.0.1:8787/pub/uploads/2026/x.pdf")
    expect(() =>
      buildPublicMediaUrl("http://cdn.example.com", "uploads/2026/x.pdf")
    ).toThrow(ServiceError)
  })
})

// ── In-memory storage + DB harness ──────────────────────────────────────────
function makeStorage(overrides: Partial<ObjectStoragePort> = {}) {
  const objects = new Map<string, { bytes: Uint8Array; contentType: string }>()
  const calls: string[] = []
  const storage: ObjectStoragePort = {
    async presignPut({ key, mime, expiresInSeconds }) {
      calls.push(`presign:${key}`)
      return {
        url: `https://r2.test/bucket/${key}?X-Amz-Signature=${"a".repeat(64)}`,
        headers: {},
        expiresAt: new Date(T0.getTime() + expiresInSeconds * 1000),
      }
    },
    async inspectObject(key): Promise<ObjectInspection | null> {
      calls.push(`inspect:${key}`)
      const found = objects.get(key)
      if (!found) return null
      return {
        size: found.bytes.length,
        contentType: found.contentType,
        magic: found.bytes.slice(0, 64),
        checksumSha256: createHash("sha256").update(found.bytes).digest("hex"),
      }
    },
    async deleteObject(key) {
      calls.push(`delete:${key}`)
      objects.delete(key)
    },
    ...overrides,
  }
  return { storage, objects, calls }
}

function makeMediaRow(overrides: Partial<MediaRow> = {}): MediaRow {
  return {
    id: KEY_UUID,
    filename: "portrait.png",
    key: `uploads/2026/${KEY_UUID}.png`,
    mime: "image/png",
    size: PNG_BYTES.length,
    url: `https://media.example.com/uploads/2026/${KEY_UUID}.png`,
    width: 800,
    height: 800,
    alt: "Salim Shaikh portrait",
    checksum: null,
    uploadedById: ADMIN.id,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
    ...overrides,
  }
}

function matchesWhere(row: MediaRow, where: Record<string, any> = {}): boolean {
  if ("deletedAt" in where) {
    const cond = where.deletedAt
    if (cond === null && row.deletedAt !== null) return false
    if (
      cond &&
      typeof cond === "object" &&
      "not" in cond &&
      row.deletedAt === null
    )
      return false
  }
  if (where.mime) {
    if (typeof where.mime === "string" && row.mime !== where.mime) return false
    if (where.mime?.in && !where.mime.in.includes(row.mime)) return false
  }
  if (where.OR) {
    const q = where.OR.some((clause: Record<string, any>) =>
      Object.entries(clause).every(([field, cond]) =>
        String(row[field as keyof MediaRow] ?? "")
          .toLowerCase()
          .includes(String(cond.contains).toLowerCase())
      )
    )
    if (!q) return false
  }
  return true
}

function makeDb(initial: MediaRow[] = []) {
  const rows = [...initial]
  const refs = {
    profiles: [] as Array<Record<string, any>>,
    settings: [] as Array<Record<string, any>>,
    articles: [] as Array<Record<string, any>>,
    blogs: [] as Array<Record<string, any>>,
    certifications: [] as Array<Record<string, any>>,
  }
  const ownerFind = (items: Array<Record<string, any>>, field: string) => ({
    async findMany({ where }: any = {}) {
      const ids: string[] = where?.[field]?.in ?? []
      return items.filter((item) => item[field] && ids.includes(item[field]))
    },
  })

  const db: MediaDbClient = {
    media: {
      async findUnique({ where }: any) {
        return (
          rows.find(
            (row) =>
              (where.id && row.id === where.id) ||
              (where.key && row.key === where.key)
          ) ?? null
        )
      },
      async findFirst({ where }: any = {}) {
        return (
          rows.find(
            (row) =>
              (!where.id || row.id === where.id) && matchesWhere(row, where)
          ) ?? null
        )
      },
      async findMany({ where, skip = 0, take = 20 }: any = {}) {
        return rows
          .filter((row) => matchesWhere(row, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take)
      },
      async count({ where }: any = {}) {
        return rows.filter((row) => matchesWhere(row, where)).length
      },
      async create({ data }: any) {
        if (rows.some((row) => row.key === data.key)) {
          const err = Object.assign(new Error("Unique constraint failed"), {
            code: "P2002",
            meta: { target: ["key"] },
          })
          throw err
        }
        const row: MediaRow = {
          id: data.id ?? KEY_UUID,
          filename: data.filename,
          key: data.key,
          mime: data.mime,
          size: data.size,
          url: data.url,
          width: data.width ?? null,
          height: data.height ?? null,
          alt: data.alt,
          checksum: data.checksum ?? null,
          uploadedById: data.uploadedById ?? null,
          createdAt: data.createdAt ?? T0,
          updatedAt: data.updatedAt ?? T0,
          deletedAt: data.deletedAt ?? null,
        }
        rows.push(row)
        return row
      },
      async updateMany({ where, data }: any) {
        let count = 0
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i]!
          if (where.id && row.id !== where.id) continue
          if (where.updatedAt) {
            const expected = where.updatedAt as Date
            if (row.updatedAt.getTime() !== expected.getTime()) continue
          }
          if (!matchesWhere(row, where)) continue
          rows[i] = { ...row, ...data }
          count++
        }
        return { count }
      },
      async delete({ where }: any) {
        const index = rows.findIndex((row) => row.id === where.id)
        if (index < 0) throw new Error("not found")
        const [removed] = rows.splice(index, 1)
        return removed!
      },
    } as unknown as MediaDbClient["media"],
    profile: {
      async findMany({ where }: any = {}) {
        const ids: string[] = where?.OR?.[0]?.avatarMediaId?.in ?? []
        return refs.profiles.filter(
          (p) =>
            (p.avatarMediaId && ids.includes(p.avatarMediaId)) ||
            (p.resumeMediaId && ids.includes(p.resumeMediaId))
        )
      },
    } as unknown as MediaDbClient["profile"],
    settings: ownerFind(
      refs.settings,
      "ogImageMediaId"
    ) as unknown as MediaDbClient["settings"],
    article: ownerFind(
      refs.articles,
      "coverMediaId"
    ) as unknown as MediaDbClient["article"],
    blog: ownerFind(
      refs.blogs,
      "coverMediaId"
    ) as unknown as MediaDbClient["blog"],
    certification: ownerFind(
      refs.certifications,
      "mediaId"
    ) as unknown as MediaDbClient["certification"],
  }
  return { db, rows, refs }
}

// ── Presign + confirm ───────────────────────────────────────────────────────
describe("presignMediaUpload & confirmMediaUpload", () => {
  it("requires an admin and fails closed with a UI-safe message when R2 is unconfigured", async () => {
    await expectCode(
      presignMediaUpload(
        null,
        {},
        { storage: null, grantSecret: SECRET, publicBaseUrl: null }
      ),
      "UNAUTHORIZED"
    )
    const error = await expectCode(
      presignMediaUpload(
        ADMIN,
        {
          filename: "portrait.png",
          mime: "image/png",
          size: PNG_BYTES.length,
          kind: "image",
          alt: "Salim Shaikh portrait",
        },
        { storage: null, grantSecret: SECRET, publicBaseUrl: null }
      ),
      "CONFLICT"
    )
    expect(error.safeMessage).toMatch(/not configured/i)
    expect(error.safeMessage).not.toContain(SECRET)
  })

  it("presigns, verifies stored size + Content-Type + magic bytes + checksum, and confirms idempotently", async () => {
    const { db, rows } = makeDb()
    const { storage, objects } = makeStorage()
    const deps = {
      db,
      storage,
      grantSecret: SECRET,
      publicBaseUrl: "https://media.example.com/",
      clock,
      createId: () => KEY_UUID,
    }
    const presigned = await presignMediaUpload(
      ADMIN,
      {
        filename: "portrait.png",
        mime: "image/png",
        size: PNG_BYTES.length,
        kind: "image",
        alt: "Salim Shaikh portrait",
      },
      deps
    )
    expect(presigned.key).toBe(`uploads/2026/${KEY_UUID}.png`)
    expect(presigned.headers["content-type"]).toBe("image/png")
    expect(presigned.publicUrl).toBe(
      `https://media.example.com/uploads/2026/${KEY_UUID}.png`
    )
    // Storage credentials/grant secret never appear in the signed URL or headers.
    expect(JSON.stringify(presigned.headers)).not.toContain(SECRET)

    // Confirm before the object lands → VALIDATION, no row created.
    await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Salim Shaikh portrait",
          width: 800,
          height: 800,
        },
        deps
      ),
      "VALIDATION"
    )
    expect(rows).toHaveLength(0)

    // Spoofed PNG header containing HTML bytes → rejected by magic-byte check.
    objects.set(presigned.key, {
      bytes: new TextEncoder()
        .encode("<html>not a png</html>")
        .slice(0, PNG_BYTES.length),
      contentType: "image/png",
    })
    const spoof = await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Salim Shaikh portrait",
          width: 800,
          height: 800,
        },
        deps
      ),
      "VALIDATION"
    )
    expect(spoof.safeMessage).toMatch(/contents do not match/i)

    // Wrong byte size → rejected.
    objects.set(presigned.key, {
      bytes: Uint8Array.from([...PNG_BYTES, 0]),
      contentType: "image/png",
    })
    const wrongSize = await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Salim Shaikh portrait",
        },
        deps
      ),
      "VALIDATION"
    )
    expect(wrongSize.safeMessage).toMatch(/byte size/i)

    // Wrong stored Content-Type → rejected.
    objects.set(presigned.key, {
      bytes: PNG_BYTES,
      contentType: "application/octet-stream",
    })
    const wrongType = await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Salim Shaikh portrait",
        },
        deps
      ),
      "VALIDATION"
    )
    expect(wrongType.safeMessage).toMatch(/Content-Type/)

    // Valid object + mismatched client checksum → rejected when R2 exposes checksum.
    objects.set(presigned.key, {
      bytes: PNG_BYTES,
      contentType: "image/png; charset=binary",
    })
    const checksumMismatch = await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Salim Shaikh portrait",
          checksum: "0".repeat(64),
        },
        deps
      ),
      "VALIDATION"
    )
    expect(checksumMismatch.safeMessage).toMatch(/checksum/i)

    const realChecksum = createHash("sha256").update(PNG_BYTES).digest("hex")
    const confirmed = await confirmMediaUpload(
      ADMIN,
      {
        key: presigned.key,
        grant: presigned.grant,
        expectedMime: "image/png",
        kind: "image",
        alt: "Salim Shaikh portrait",
        width: 800,
        height: 800,
        checksum: realChecksum,
      },
      deps
    )
    expect(confirmed.idempotent).toBe(false)
    expect(confirmed.asset.width).toBe(800)
    expect(confirmed.asset.checksum).toBe(realChecksum)
    expect(rows).toHaveLength(1)

    // Retrying after a lost response returns the existing row without duplicating.
    const retried = await confirmMediaUpload(
      ADMIN,
      {
        key: presigned.key,
        grant: presigned.grant,
        expectedMime: "image/png",
        kind: "image",
        alt: "Salim Shaikh portrait",
        width: 800,
        height: 800,
      },
      { ...deps, storage: makeStorage().storage }
    )
    expect(retried.idempotent).toBe(true)
    expect(retried.asset.id).toBe(confirmed.asset.id)
    expect(rows).toHaveLength(1)
  })

  it("rejects cross-actor confirms, expired grants, >40MP images, and defaults PDF titles from filename", async () => {
    const { db } = makeDb()
    const { storage, objects } = makeStorage()
    const deps = {
      db,
      storage,
      grantSecret: SECRET,
      publicBaseUrl: "https://media.example.com",
      clock,
      createId: () => KEY_UUID,
    }
    const presigned = await presignMediaUpload(
      ADMIN,
      {
        filename: "salim-shaikh_cv.pdf",
        mime: "application/pdf",
        size: PDF_BYTES.length,
        kind: "resume",
      },
      deps
    )
    objects.set(presigned.key, {
      bytes: PDF_BYTES,
      contentType: "application/pdf",
    })

    await expectCode(
      confirmMediaUpload(
        OTHER_ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "application/pdf",
          kind: "resume",
        },
        deps
      ),
      "FORBIDDEN"
    )
    await expectCode(
      confirmMediaUpload(
        ADMIN,
        {
          key: presigned.key,
          grant: presigned.grant,
          expectedMime: "application/pdf",
          kind: "resume",
        },
        { ...deps, clock: { now: () => new Date(T0.getTime() + 11 * 60_000) } }
      ),
      "VALIDATION"
    )

    const outcome = await confirmMediaUpload(
      ADMIN,
      {
        key: presigned.key,
        grant: presigned.grant,
        expectedMime: "application/pdf",
        kind: "resume",
      },
      deps
    )
    expect(outcome.asset.alt).toBe("salim shaikh cv")
    expect(outcome.asset.width).toBeNull()

    const img = await presignMediaUpload(
      ADMIN,
      {
        filename: "huge.png",
        mime: "image/png",
        size: 1024,
        kind: "image",
        alt: "Huge image",
      },
      { ...deps, createId: () => "77777777-7777-4777-8777-777777777777" }
    )
    objects.set(img.key, { bytes: PNG_BYTES, contentType: "image/png" })
    // Schema rejects >40MP before any DB write.
    await expect(
      confirmMediaUpload(
        ADMIN,
        {
          key: img.key,
          grant: img.grant,
          expectedMime: "image/png",
          kind: "image",
          alt: "Huge image",
          width: 7000,
          height: 6000,
        },
        deps
      )
    ).rejects.toMatchObject({ name: "ZodError" })
  })
})

// ── Metadata, references, trash / restore / hard delete ─────────────────────
describe("media metadata, references, and lifecycle", () => {
  it("updates alt/filename with CAS, monotonic timestamps, and extension guard", async () => {
    const existing = makeMediaRow({ mime: "image/jpeg", filename: "old.jpg" })
    const { db } = makeDb([existing])

    await expectCode(
      updateMediaMetadata(
        ADMIN,
        {
          id: existing.id,
          alt: "New alt",
          filename: "renamed.png",
        },
        db,
        clock
      ),
      "VALIDATION"
    )

    await expectCode(
      updateMediaMetadata(
        ADMIN,
        {
          id: existing.id,
          alt: "New alt",
          filename: "renamed.jpeg",
          expectedUpdatedAt: new Date(T0.getTime() - 5000).toISOString(),
        },
        db,
        clock
      ),
      "CONFLICT"
    )

    // Same `clock.now()` as existing.updatedAt → monotonic +1 ms.
    const updated = await updateMediaMetadata(
      ADMIN,
      {
        id: existing.id,
        alt: "New alt",
        filename: "renamed.jpeg",
        expectedUpdatedAt: T0.toISOString(),
      },
      db,
      clock
    )
    expect(updated.after.filename).toBe("renamed.jpeg")
    expect(updated.after.updatedAt.getTime()).toBe(T0.getTime() + 1)

    // Replay with the now-stale revision fails.
    await expectCode(
      updateMediaMetadata(
        ADMIN,
        {
          id: existing.id,
          alt: "Again",
          filename: "renamed.jpeg",
          expectedUpdatedAt: T0.toISOString(),
        },
        db,
        clock
      ),
      "CONFLICT"
    )
  })

  it("surfaces live AND soft-deleted owner references and blocks trash & hard delete until unlinked", async () => {
    const existing = makeMediaRow()
    const { db, refs } = makeDb([existing])
    refs.profiles.push({
      key: "default",
      status: "PUBLISHED",
      deletedAt: null,
      avatarMediaId: existing.id,
      resumeMediaId: null,
    })
    refs.certifications.push({
      id: "88888888-8888-4888-8888-888888888888",
      title: "CKA",
      status: "PUBLISHED",
      deletedAt: T0,
      mediaId: existing.id,
    })

    const listed = await listAdminMedia(ADMIN, {}, db)
    const item = listed.result.items[0]!
    expect(item.references).toHaveLength(2)
    expect(listed.counts.inUse).toBe(1)
    expect(
      item.references.map((ref) => `${ref.field}:${ref.ownerDeleted}`).sort()
    ).toEqual(["avatarMediaId:false", "mediaId:true"])

    const trashErr = await expectCode(
      trashMedia(ADMIN, { id: existing.id }, db, clock),
      "CONFLICT"
    )
    expect(trashErr.safeMessage).toMatch(/used by/i)

    await expectCode(
      permanentlyDeleteMedia(
        ADMIN,
        { id: existing.id, confirmFilename: existing.filename },
        { db }
      ),
      "CONFLICT"
    )

    // Unlink live owner; soft-deleted certification still blocks deletion (FK Restrict).
    refs.profiles[0]!.avatarMediaId = null
    await expectCode(
      trashMedia(ADMIN, { id: existing.id }, db, clock),
      "CONFLICT"
    )

    refs.certifications.length = 0
    const trashed = await trashMedia(ADMIN, { id: existing.id }, db, clock)
    expect(trashed.changed).toBe(true)
    expect(trashed.after.deletedAt).not.toBeNull()
  })

  it("restores idempotently and permanently deletes DB-first with typed confirm + safe R2 failure handling", async () => {
    const existing = makeMediaRow({ deletedAt: T0 })
    const { db, rows } = makeDb([existing])
    const deletedKeys: string[] = []
    const { storage } = makeStorage({
      async deleteObject(key) {
        // DB row must already be gone before R2 delete runs.
        expect(rows).toHaveLength(0)
        deletedKeys.push(key)
      },
    })

    await expectCode(
      permanentlyDeleteMedia(
        ADMIN,
        { id: existing.id, confirmFilename: "wrong.png" },
        { db, storage }
      ),
      "VALIDATION"
    )
    expect(rows).toHaveLength(1)

    const restored = await restoreMedia(ADMIN, { id: existing.id }, db, clock)
    expect(restored.changed).toBe(true)
    expect(restored.after.deletedAt).toBeNull()
    const again = await restoreMedia(ADMIN, { id: existing.id }, db, clock)
    expect(again.changed).toBe(false)

    // Active media cannot be permanently deleted directly.
    await expectCode(
      permanentlyDeleteMedia(
        ADMIN,
        { id: existing.id, confirmFilename: existing.filename },
        { db, storage }
      ),
      "CONFLICT"
    )

    await trashMedia(ADMIN, { id: existing.id }, db, clock)
    const outcome = await permanentlyDeleteMedia(
      ADMIN,
      { id: existing.id, confirmFilename: `  ${existing.filename} ` },
      { db, storage }
    )
    expect(outcome.objectRemoved).toBe(true)
    expect(outcome.objectDeleteFailed).toBe(false)
    expect(deletedKeys).toEqual([existing.key])
    expect(rows).toHaveLength(0)

    // Failing R2 delete never resurrects or leaves a dangling DB row.
    const second = makeMediaRow({
      id: "99999999-9999-4999-8999-999999999999",
      key: "uploads/2026/99999999-9999-4999-8999-999999999999.png",
      deletedAt: T0,
    })
    const secondDb = makeDb([second])
    const failed = await permanentlyDeleteMedia(
      ADMIN,
      { id: second.id, confirmFilename: second.filename },
      {
        db: secondDb.db,
        storage: makeStorage({
          async deleteObject() {
            throw new Error("R2 timeout")
          },
        }).storage,
      }
    )
    expect(failed.objectRemoved).toBe(false)
    expect(failed.objectDeleteFailed).toBe(true)
    expect(secondDb.rows).toHaveLength(0)
  })

  it("filters library & picker by kind/search/trash and reports out-of-range pages", async () => {
    const image = makeMediaRow()
    const pdf = makeMediaRow({
      id: "44444444-4444-4444-8444-444444444444",
      filename: "cv.pdf",
      key: "uploads/2026/44444444-4444-4444-8444-444444444444.pdf",
      mime: "application/pdf",
      alt: "salim shaikh cv",
      width: null,
      height: null,
    })
    const trashed = makeMediaRow({
      id: "55555555-5555-4555-8555-555555555555",
      filename: "old-avatar.png",
      key: "uploads/2026/55555555-5555-4555-8555-555555555555.png",
      deletedAt: T0,
    })
    const { db } = makeDb([image, pdf, trashed])

    const resumes = await listAdminMedia(ADMIN, { kind: "resume" }, db)
    expect(resumes.result.items.map((item) => item.id)).toEqual([pdf.id])
    expect(resumes.counts).toMatchObject({
      active: 2,
      trash: 1,
      images: 1,
      resumes: 1,
    })

    const trashView = await listAdminMedia(ADMIN, { view: "trash" }, db)
    expect(trashView.result.items.map((item) => item.id)).toEqual([trashed.id])

    const search = await listAdminMedia(ADMIN, { q: "portrait" }, db)
    expect(search.result.items.map((item) => item.id)).toEqual([image.id])

    const outOfRange = await listAdminMedia(ADMIN, { page: "9" }, db)
    expect(outOfRange.outOfRange).toBe(true)
    expect(outOfRange.result.items).toHaveLength(0)

    const picker = await listMediaForPicker(ADMIN, { kind: "image" }, db)
    expect(picker.items.map((item) => item.id)).toEqual([image.id])
    expect(picker.items[0]).not.toHaveProperty("key")
    expect(picker.items[0]!.inUse).toBe(false)

    expect(await getMediaSummaryForAdmin(ADMIN, trashed.id, db)).toBeNull()
    expect(await getMediaSummaryForAdmin(ADMIN, "not-a-uuid", db)).toBeNull()
    expect((await getMediaSummaryForAdmin(ADMIN, image.id, db))?.id).toBe(
      image.id
    )
  })
})
