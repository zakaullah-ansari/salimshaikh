import type { AllowedUploadMime } from "@workspace/schemas"

export interface PresignedPut {
  url: string
  headers: Record<string, string>
  expiresAt: Date
}

export interface ObjectInspection {
  size: number
  contentType: string | null
  /** Leading object bytes for magic-byte verification (fail-closed when null). */
  magic: Uint8Array | null
  /** Base64 or hex SHA-256 checksum header when storage provides one. */
  checksumSha256?: string | null
}

/**
 * Outbound object-storage port (implemented by Cloudflare R2 in
 * `@workspace/actions/server`). Pure services never import SDKs or call fetch.
 */
export interface ObjectStoragePort {
  /** Local SigV4 query presign — MUST NOT perform network I/O. */
  presignPut(input: {
    key: string
    mime: AllowedUploadMime
    size: number
    expiresInSeconds: number
  }): Promise<PresignedPut>
  /** HEAD + leading-byte read; returns null when the key does not exist. */
  inspectObject(key: string): Promise<ObjectInspection | null>
  /** Idempotent delete: missing keys are treated as already removed. */
  deleteObject(key: string): Promise<void>
}
