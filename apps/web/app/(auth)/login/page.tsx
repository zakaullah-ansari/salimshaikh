import Link from "next/link"
import { redirect } from "next/navigation"
import { safeAdminRedirect } from "@workspace/actions/server"
import { getOptionalAdmin } from "@workspace/actions/server"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@workspace/ui/components/card"

import { LoginForm } from "@/components/admin/login-form"

export const dynamic = "force-dynamic"

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next
  const next = safeAdminRedirect(rawNext)

  // Before credentials are configured (build/preview), render the form instead
  // of failing at import time; submissions fail closed with a correlation ID.
  try {
    const actor = await getOptionalAdmin({ rotate: false })
    if (actor) redirect(next)
  } catch {
    // Missing/unreachable env or DB: show login screen; action validates env.
  }

  return (
    <div className="w-full max-w-md">
      <Card className="shadow-sm">
        <CardHeader className="gap-3">
          <p className="text-xs font-semibold tracking-[0.16em] text-primary-strong uppercase">
            Portfolio admin
          </p>
          <h1 className="font-heading text-2xl font-medium text-balance">
            Sign in
          </h1>
          <CardDescription>
            Use your administrator email and password to manage site content.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <LoginForm next={next} />
          <p className="text-center text-sm text-muted-foreground">
            <Link
              href="/"
              className="rounded-full underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Back to public portfolio
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
