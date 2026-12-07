/**
 * Pure CSP derivation for `next.config.ts` (build-time env only; no secrets).
 * Keeps zero-env `next build` working while removing `https:` wildcards from
 * `img-src` and `connect-src` once media/storage origins are known.
 */
export interface MediaCspOrigins {
  /** Origin allowed in `img-src` for public media URLs. */
  publicOrigin: string | null
  /** Origin allowed in `connect-src` for direct browser PUT to R2 / S3. */
  storageOrigin: string | null
}

type EnvLike = Record<string, string | undefined>

function isLoopback(hostname: string): boolean {
  return (
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]"
  )
}

export function safeMediaOrigin(raw: string | undefined): string | null {
  if (!raw?.trim()) return null
  try {
    const url = new URL(raw.trim())
    if (url.username || url.password) return null
    const isHttps = url.protocol === "https:"
    const isLoopbackHttp = url.protocol === "http:" && isLoopback(url.hostname)
    if (!isHttps && !isLoopbackHttp) return null
    return url.origin
  } catch {
    return null
  }
}

export function resolveMediaCspOrigins(
  env: EnvLike = process.env
): MediaCspOrigins {
  const publicOrigin = safeMediaOrigin(env.R2_PUBLIC_URL)
  const endpointOrigin = safeMediaOrigin(env.R2_ENDPOINT)
  const accountId = env.R2_ACCOUNT_ID?.trim() ?? ""
  const hasDefaultR2 =
    !env.R2_ENDPOINT?.trim() &&
    /^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/.test(accountId) &&
    Boolean(
      env.R2_ACCESS_KEY_ID?.trim() &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET?.trim()
    )

  return {
    publicOrigin,
    storageOrigin:
      endpointOrigin ??
      (hasDefaultR2 ? `https://${accountId}.r2.cloudflarestorage.com` : null),
  }
}

function isExplicitLoopbackSite(env: EnvLike): boolean {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim()
  if (!raw) return false
  try {
    const url = new URL(raw)
    return url.protocol === "http:" && isLoopback(url.hostname)
  } catch {
    return false
  }
}

export function buildContentSecurityPolicy(options: {
  isDev: boolean
  env?: EnvLike
}): string {
  const { isDev } = options
  const env = options.env ?? process.env
  const { publicOrigin, storageOrigin } = resolveMediaCspOrigins(env)

  const imgSrc = ["'self'", "data:", "blob:"]
  if (publicOrigin) imgSrc.push(publicOrigin)

  const connectSrc = ["'self'"]
  if (storageOrigin) connectSrc.push(storageOrigin)
  // Next dev HMR / error overlay WebSocket only in development.
  if (isDev) connectSrc.push("ws:", "wss:")

  // Never force-upgrade loopback subresources when the site itself is
  // explicitly served over local http:// (local prod-mode testing).
  const upgrade =
    !isDev && !isExplicitLoopbackSite(env) ? ["upgrade-insecure-requests"] : []

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connectSrc.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...upgrade,
  ].join("; ")
}
