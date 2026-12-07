import { createHash, createHmac } from "node:crypto"

export const EMPTY_PAYLOAD_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

export interface SigV4Credentials {
  accessKeyId: string
  secretAccessKey: string
  /** `"auto"` for Cloudflare R2; `"us-east-1"` etc. for AWS S3 / test vectors. */
  region?: string
  service?: string
}

export interface SignedRequest {
  url: string
  headers: Record<string, string>
  /** Exposed for deterministic tests / diagnostics (never contains secrets). */
  canonicalRequest: string
  signature: string
}

export function sigv4Sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex")
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac("sha256", key).update(value, "utf8").digest()
}

/** RFC 3986 encoding required by AWS SigV4 (`!'()*` percent-encoded). */
export function sigv4Encode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

/** Encodes each `/`-separated path segment once (safe for already-encoded UUID keys). */
export function sigv4EncodePath(pathname: string): string {
  return pathname
    .split("/")
    .map((segment) => sigv4Encode(segment))
    .join("/")
}

export function canonicalQueryFromEntries(
  entries: Iterable<readonly [string, string]>
): string {
  const pairs = [...entries].map(
    ([k, v]) => [sigv4Encode(k), sigv4Encode(v)] as const
  )
  pairs.sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0
  )
  return pairs.map(([k, v]) => `${k}=${v}`).join("&")
}

export function amzTimestamp(date: Date): {
  amzDate: string
  dateStamp: string
} {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, "")
  return { amzDate, dateStamp: amzDate.slice(0, 8) }
}

function deriveSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service: string
): Buffer {
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, service)
  return hmac(kService, "aws4_request")
}

function normalizeHeaderValue(value: string): string {
  return value.trim().replace(/\s+/g, " ")
}

function buildCanonicalAndSignature({
  method,
  host,
  canonicalUri,
  canonicalQuery,
  headers,
  payloadHash,
  amzDate,
  dateStamp,
  credentials,
}: {
  method: string
  host: string
  canonicalUri: string
  canonicalQuery: string
  headers: Record<string, string>
  payloadHash: string
  amzDate: string
  dateStamp: string
  credentials: Required<
    Pick<SigV4Credentials, "accessKeyId" | "secretAccessKey">
  > & {
    region: string
    service: string
  }
}) {
  const sortedNames = Object.keys(headers).sort()
  const canonicalHeaders = sortedNames
    .map((name) => `${name}:${normalizeHeaderValue(headers[name]!)}\n`)
    .join("")
  const signedHeaders = sortedNames.join(";")
  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n")

  const scope = `${dateStamp}/${credentials.region}/${credentials.service}/aws4_request`
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sigv4Sha256Hex(canonicalRequest),
  ].join("\n")
  const signingKey = deriveSigningKey(
    credentials.secretAccessKey,
    dateStamp,
    credentials.region,
    credentials.service
  )
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex")

  return { canonicalRequest, signedHeaders, scope, signature }
}

function resolveCredentials(credentials: SigV4Credentials) {
  return {
    accessKeyId: credentials.accessKeyId,
    secretAccessKey: credentials.secretAccessKey,
    region: credentials.region ?? "auto",
    service: credentials.service ?? "s3",
  }
}

/** Header-signed request (HEAD / ranged GET / DELETE against R2 S3 API). */
export function signS3Request({
  method,
  url,
  now,
  credentials: inputCredentials,
  extraHeaders = {},
}: {
  method: "HEAD" | "GET" | "DELETE"
  url: string
  now: Date
  credentials: SigV4Credentials
  /** Lowercase header names (e.g. `{ range: "bytes=0-63" }`). */
  extraHeaders?: Record<string, string>
}): SignedRequest {
  const target = new URL(url)
  const credentials = resolveCredentials(inputCredentials)
  const { amzDate, dateStamp } = amzTimestamp(now)
  const host = target.host
  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": EMPTY_PAYLOAD_SHA256,
    "x-amz-date": amzDate,
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers[key.toLowerCase()] = value
  }

  const { canonicalRequest, signedHeaders, scope, signature } =
    buildCanonicalAndSignature({
      method,
      host,
      canonicalUri: sigv4EncodePath(target.pathname || "/"),
      canonicalQuery: canonicalQueryFromEntries(target.searchParams.entries()),
      headers,
      payloadHash: EMPTY_PAYLOAD_SHA256,
      amzDate,
      dateStamp,
      credentials,
    })

  const { host: _omitHost, ...sendHeaders } = headers
  void _omitHost
  return {
    url: target.toString(),
    headers: {
      ...sendHeaders,
      authorization: `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    canonicalRequest,
    signature,
  }
}

/** Query-presigned PUT (`SignedHeaders=host`, `UNSIGNED-PAYLOAD`) for direct browser upload. */
export function presignS3PutUrl({
  url,
  now,
  expiresInSeconds,
  credentials: inputCredentials,
}: {
  url: string
  now: Date
  expiresInSeconds: number
  credentials: SigV4Credentials
}): SignedRequest & { expiresAt: Date } {
  const target = new URL(url)
  const credentials = resolveCredentials(inputCredentials)
  const { amzDate, dateStamp } = amzTimestamp(now)
  const scope = `${dateStamp}/${credentials.region}/${credentials.service}/aws4_request`
  const expires = Math.min(3600, Math.max(60, Math.trunc(expiresInSeconds)))

  const query = new URLSearchParams(target.searchParams)
  query.set("X-Amz-Algorithm", "AWS4-HMAC-SHA256")
  query.set("X-Amz-Credential", `${credentials.accessKeyId}/${scope}`)
  query.set("X-Amz-Date", amzDate)
  query.set("X-Amz-Expires", String(expires))
  query.set("X-Amz-SignedHeaders", "host")

  const canonicalQuery = canonicalQueryFromEntries(query.entries())
  const { canonicalRequest, signature } = buildCanonicalAndSignature({
    method: "PUT",
    host: target.host,
    canonicalUri: sigv4EncodePath(target.pathname || "/"),
    canonicalQuery,
    headers: { host: target.host },
    payloadHash: "UNSIGNED-PAYLOAD",
    amzDate,
    dateStamp,
    credentials,
  })

  return {
    url: `${target.origin}${sigv4EncodePath(target.pathname)}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    headers: {},
    canonicalRequest,
    signature,
    expiresAt: new Date(now.getTime() + expires * 1000),
  }
}
