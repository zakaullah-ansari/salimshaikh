import { createHmac, timingSafeEqual } from "node:crypto"
import {
  mediaUploadGrantPayloadSchema,
  type MediaUploadGrantPayload,
} from "@workspace/schemas"

const GRANT_PREFIX = "portfolio:media-upload-grant:v1:"

function mac(secret: string, encodedPayload: string): Buffer {
  return createHmac("sha256", secret)
    .update(`${GRANT_PREFIX}${encodedPayload}`, "utf8")
    .digest()
}

/**
 * Stateless, tamper-evident upload grant: proves THIS server generated `key`
 * for THIS admin with an exact filename / MIME / byte size / kind, with a short
 * expiry, so confirm never trusts client-supplied key or size alone.
 */
export function signUploadGrant(
  payload: MediaUploadGrantPayload,
  secret: string
): string {
  const parsed = mediaUploadGrantPayloadSchema.parse(payload)
  const encoded = Buffer.from(JSON.stringify(parsed), "utf8").toString(
    "base64url"
  )
  return `${encoded}.${mac(secret, encoded).toString("base64url")}`
}

export type GrantVerification =
  | { ok: true; payload: MediaUploadGrantPayload }
  | { ok: false; reason: "malformed" | "signature" | "expired" }

export function verifyUploadGrant(
  token: string,
  secret: string,
  now: Date
): GrantVerification {
  const dot = token.lastIndexOf(".")
  if (dot <= 0 || dot === token.length - 1 || token.length > 4096) {
    return { ok: false, reason: "malformed" }
  }
  const encoded = token.slice(0, dot)
  const providedB64 = token.slice(dot + 1)
  if (!/^[A-Za-z0-9_-]{43}$/.test(providedB64)) {
    return { ok: false, reason: "malformed" }
  }

  const expected = mac(secret, encoded)
  const provided = Buffer.from(providedB64, "base64url")
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return { ok: false, reason: "signature" }
  }

  try {
    const parsed = mediaUploadGrantPayloadSchema.safeParse(
      JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"))
    )
    if (!parsed.success) return { ok: false, reason: "malformed" }
    if (parsed.data.exp < now.getTime()) return { ok: false, reason: "expired" }
    return { ok: true, payload: parsed.data }
  } catch {
    return { ok: false, reason: "malformed" }
  }
}
