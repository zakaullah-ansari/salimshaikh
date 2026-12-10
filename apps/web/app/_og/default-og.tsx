import { ImageResponse } from "next/og"

import { profile } from "@/data/profile"
import { deriveMonogram } from "@/lib/public/view-model"

export const ogSize = { width: 1200, height: 630 } as const

export const ogAlt = `${profile.name} — ${profile.role}, ${profile.departmentShort} at ${profile.institutionShort}`

/**
 * Default 1200×630 Open Graph / Twitter card rendered from the verified
 * static baseline only (no database, no network) — safe to prerender at
 * build time. Used when a route has no bespoke `openGraph.images`.
 */
export function renderDefaultOgImage(): ImageResponse {
  const monogram = deriveMonogram(profile.name)
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background:
          "linear-gradient(135deg, #05231a 0%, #0b3b2a 55%, #124f38 100%)",
        color: "#eef7f1",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 92,
            height: 92,
            borderRadius: 9999,
            border: "2px solid rgba(167, 243, 208, 0.35)",
            background: "rgba(167, 243, 208, 0.12)",
            color: "#a7f3d0",
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: 2,
          }}
        >
          {monogram}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 20,
            letterSpacing: 6,
            color: "#8fd3b4",
          }}
        >
          ACADEMIC PORTFOLIO
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            display: "flex",
            fontSize: 74,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -2,
            color: "#f4fbf7",
          }}
        >
          {profile.name}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 30,
            color: "#cdeed9",
            lineHeight: 1.3,
          }}
        >
          {profile.role}, {profile.departmentShort}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 24,
            color: "#9ed0b6",
            lineHeight: 1.35,
          }}
        >
          {profile.institution}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          borderTop: "1px solid rgba(167, 243, 208, 0.25)",
          paddingTop: 26,
        }}
      >
        <div
          style={{
            display: "flex",
            width: 14,
            height: 14,
            borderRadius: 9999,
            background: "#34d399",
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 25,
            color: "#d9f2e5",
            lineHeight: 1.3,
          }}
        >
          {profile.tagline}
        </div>
      </div>
    </div>,
    { ...ogSize }
  )
}
