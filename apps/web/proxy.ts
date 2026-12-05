import { NextResponse, type NextRequest } from "next/server"

// Keep in sync with SESSION_COOKIE_NAME in @workspace/services (Edge middleware
// must stay dependency-light: cookie presence ONLY — no Prisma, no argon2).
const SESSION_COOKIE_NAME = "sg_session"

export default function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.next()
  }

  const loginUrl = new URL("/login", request.url)
  loginUrl.searchParams.set(
    "next",
    `${request.nextUrl.pathname}${request.nextUrl.search}`
  )
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ["/admin/:path*"],
}
