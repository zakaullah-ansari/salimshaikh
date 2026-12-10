import type { NextConfig } from "next"

import { buildContentSecurityPolicy } from "./lib/security/csp"

const isDev = process.env.NODE_ENV !== "production"

// Baseline CSP without a per-request nonce: blocks external script/frame/object
// injection; img-src / connect-src are restricted to configured R2 origins.
const contentSecurityPolicy = buildContentSecurityPolicy({ isDev })

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]),
]

const nextConfig: NextConfig = {
  transpilePackages: [
    "@workspace/ui",
    "@workspace/schemas",
    "@workspace/db",
    "@workspace/services",
    "@workspace/actions",
  ],
  serverExternalPackages: ["argon2"],
  poweredByHeader: false,
  allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/:path(admin|login)(/:rest*)?",
        headers: [
          { key: "Cache-Control", value: "private, no-store, must-revalidate" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ]
  },
}

export default nextConfig
