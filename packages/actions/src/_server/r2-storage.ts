import "server-only"

import type { R2Env } from "@workspace/schemas"
import {
  ServiceError,
  presignS3PutUrl,
  signS3Request,
  type ObjectInspection,
  type ObjectStoragePort,
} from "@workspace/services"

const DEFAULT_TIMEOUT_MS = 8_000
const MAGIC_READ_BYTES = 64

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]"
  )
}

/**
 * Builds the path-style S3 object URL. Enforces HTTPS off-loopback and never
 * allows userinfo or query strings in `R2_ENDPOINT`.
 */
export function buildR2ObjectUrl(env: R2Env, key: string): string {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/")
  if (env.R2_ENDPOINT) {
    const endpoint = new URL(env.R2_ENDPOINT)
    if (
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash ||
      (endpoint.protocol !== "https:" &&
        !(endpoint.protocol === "http:" && isLoopbackHost(endpoint.hostname)))
    ) {
      throw new ServiceError(
        "CONFLICT",
        "R2_ENDPOINT must be an https:// URL without credentials or query strings (http:// is allowed only on localhost)."
      )
    }
    const basePath = endpoint.pathname.replace(/\/+$/, "")
    return `${endpoint.origin}${basePath}/${encodeURIComponent(env.R2_BUCKET)}/${encodedKey}`
  }

  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/.test(env.R2_ACCOUNT_ID)) {
    throw new ServiceError(
      "CONFLICT",
      "R2_ACCOUNT_ID is invalid (or set R2_ENDPOINT explicitly for S3-compatible storage)."
    )
  }
  return `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${encodeURIComponent(env.R2_BUCKET)}/${encodedKey}`
}

async function readLeadingBytes(
  response: Response,
  maxBytes: number
): Promise<Uint8Array> {
  if (!response.body) {
    const buffer = await response.arrayBuffer()
    return new Uint8Array(buffer).slice(0, maxBytes)
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read()
      if (done) break
      if (value && value.byteLength > 0) {
        const remaining = maxBytes - total
        chunks.push(
          value.byteLength > remaining ? value.subarray(0, remaining) : value
        )
        total += Math.min(value.byteLength, remaining)
      }
    }
  } finally {
    if (total >= maxBytes) {
      await reader.cancel().catch(() => undefined)
    }
    reader.releaseLock()
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

export interface R2StorageOptions {
  timeoutMs?: number
  now?: () => Date
  fetchImpl?: typeof fetch
}

/**
 * Cloudflare R2 S3-compatible adapter over SigV4 + `fetch`.
 * - Fail-closed timeout on every outbound request.
 * - Errors carry ONLY operation + HTTP status: signed URLs (query credentials)
 *   and Authorization headers are never attached to thrown messages or logs.
 */
export function createR2Storage(
  env: R2Env,
  options: R2StorageOptions = {}
): ObjectStoragePort {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const now = options.now ?? (() => new Date())
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const credentials = {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    region: "auto",
    service: "s3",
  }

  async function sendSigned(
    operation: "HEAD" | "GET" | "DELETE",
    key: string,
    extraHeaders?: Record<string, string>
  ): Promise<Response> {
    const objectUrl = buildR2ObjectUrl(env, key)
    const signed = signS3Request({
      method: operation,
      url: objectUrl,
      now: now(),
      credentials,
      extraHeaders,
    })
    let timer: ReturnType<typeof setTimeout> | undefined
    const controller = new AbortController()
    try {
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort()
          reject(new Error(`Media storage ${operation} timed out`))
        }, timeoutMs)
      })
      return await Promise.race([
        fetchImpl(signed.url, {
          method: operation,
          headers: signed.headers,
          signal: controller.signal,
          cache: "no-store",
          redirect: "error",
        }),
        timeout,
      ])
    } catch (error) {
      // Deliberately drop URL / request headers from the surfaced error.
      if (error instanceof ServiceError) throw error
      const message =
        error instanceof Error && error.message.endsWith("timed out")
          ? error.message
          : `Media storage ${operation} request failed`
      throw new Error(message)
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  return {
    // Pure local signing — no network call, works even before the bucket CORS
    // check; browser PUT fails fast if CORS is not configured on the bucket.
    async presignPut({ key, expiresInSeconds }) {
      const objectUrl = buildR2ObjectUrl(env, key)
      const signed = presignS3PutUrl({
        url: objectUrl,
        now: now(),
        expiresInSeconds,
        credentials,
      })
      return {
        url: signed.url,
        headers: {},
        expiresAt: signed.expiresAt,
      }
    },

    async inspectObject(key): Promise<ObjectInspection | null> {
      const head = await sendSigned("HEAD", key)
      if (head.status === 404) return null
      if (!head.ok) {
        throw new Error(`Media storage HEAD failed (HTTP ${head.status})`)
      }
      const rawLength = head.headers.get("content-length")
      const size =
        rawLength === null ? Number.NaN : Number.parseInt(rawLength, 10)
      if (!Number.isSafeInteger(size) || size < 0) {
        throw new Error("Media storage HEAD omitted a valid Content-Length")
      }

      const range = await sendSigned("GET", key, {
        range: `bytes=0-${MAGIC_READ_BYTES - 1}`,
      })
      if (range.status === 404) return null
      if (range.status !== 200 && range.status !== 206) {
        throw new Error(`Media storage range GET failed (HTTP ${range.status})`)
      }
      const magic = await readLeadingBytes(range, MAGIC_READ_BYTES)
      return {
        size,
        contentType: head.headers.get("content-type"),
        magic,
        checksumSha256:
          head.headers.get("x-amz-checksum-sha256") ??
          range.headers.get("x-amz-checksum-sha256"),
      }
    },

    async deleteObject(key): Promise<void> {
      const response = await sendSigned("DELETE", key)
      // S3 DELETE is idempotent (204); 404 treated as already removed.
      if (response.ok || response.status === 404) return
      throw new Error(`Media storage DELETE failed (HTTP ${response.status})`)
    },
  }
}
