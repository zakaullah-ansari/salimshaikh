import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { unconfiguredR2EnvKeys } from "@workspace/schemas"
import { CheckCircle2, CircleAlert } from "lucide-react"

export interface EnvGroupStatus {
  label: string
  ready: boolean
  missing: string[]
}

/**
 * Reads presence/format of each secret group on the server and returns ONLY
 * variable names + booleans — never secret values.
 */
export function getEnvironmentStatus(): EnvGroupStatus[] {
  const env = process.env
  const groups: Array<{ label: string; keys: string[] }> = [
    { label: "Neon database", keys: ["DATABASE_URL", "DIRECT_URL"] },
    { label: "Session signing", keys: ["SESSION_SECRET"] },
    {
      label: "Upstash rate limiting",
      keys: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    },
    {
      label: "Cloudflare R2 media",
      keys: [
        "R2_ACCOUNT_ID",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        "R2_BUCKET",
        "R2_PUBLIC_URL",
      ],
    },
    { label: "Public site URL", keys: ["NEXT_PUBLIC_SITE_URL"] },
  ]

  return groups.map(({ label, keys }) => {
    if (label === "Cloudflare R2 media") {
      const missing = unconfiguredR2EnvKeys(env)
      return { label, ready: missing.length === 0, missing }
    }
    const missing = keys.filter((key) => {
      const value = env[key]?.trim()
      if (!value) return true
      if (key === "SESSION_SECRET") return value.length < 32
      return false
    })
    return { label, ready: missing.length === 0, missing }
  })
}

export function EnvironmentStatusCard({
  groups,
}: {
  groups: EnvGroupStatus[]
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>Environment readiness</CardTitle>
        <CardDescription>
          Checks variable presence only; secret values are never read into the
          page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <li
              key={group.label}
              className="flex min-w-0 items-start gap-3 rounded-xl border bg-muted/20 p-3.5"
            >
              {group.ready ? (
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
              ) : (
                <CircleAlert
                  className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {group.label}{" "}
                  <span className="sr-only">
                    {group.ready ? "configured" : "not fully configured"}
                  </span>
                </p>
                <p className="mt-0.5 text-xs break-words text-muted-foreground">
                  {group.ready
                    ? group.label === "Cloudflare R2 media"
                      ? "Configured (R2_ENDPOINT optional)"
                      : "Configured"
                    : `Missing or invalid: ${group.missing.join(", ")}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
