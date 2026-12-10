"use client"

import { useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { useAdminNotice } from "./notice-provider"

const SAVED_MESSAGES = {
  created: {
    title: "Draft created",
    description: "Saved privately. Publish when it is ready.",
  },
  updated: {
    title: "Changes saved",
    description: "Your updates have been recorded.",
  },
  published: {
    title: "Published",
    description:
      "Now live on the public portfolio (subject to its section visibility).",
  },
} as const

export type SavedFlag = keyof typeof SAVED_MESSAGES

/** Emits a workspace toast for `?saved=created|updated|published` once, then cleans the URL. */
export function SavedNotice({ entityLabel }: { entityLabel: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const pushNotice = useAdminNotice()
  const handledRef = useRef<string | null>(null)
  const saved = searchParams.get("saved")

  useEffect(() => {
    if (!saved || handledRef.current === saved) return
    handledRef.current = saved
    const message =
      saved in SAVED_MESSAGES ? SAVED_MESSAGES[saved as SavedFlag] : undefined
    if (!message) return

    pushNotice({
      kind: "success",
      title: `${entityLabel}: ${message.title}`,
      description: message.description,
    })

    // Strip the one-shot flag without an extra RSC fetch (Next syncs useSearchParams).
    const params = new URLSearchParams(searchParams.toString())
    params.delete("saved")
    const query = params.toString()
    window.history.replaceState(
      window.history.state,
      "",
      query ? `${pathname}?${query}` : pathname
    )
  }, [saved, entityLabel, pushNotice, pathname, searchParams])

  return null
}
