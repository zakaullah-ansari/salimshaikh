"use client"

import { useCallback, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { MutationNotice, type MutationNoticeState } from "./mutation-feedback"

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

/** Post-redirect confirmation for `?saved=created|updated|published`. */
export function SavedNotice({ entityLabel }: { entityLabel: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saved = searchParams.get("saved")
  const [dismissedKey, setDismissedKey] = useState<string | null>(null)

  const clearFlag = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("saved")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    })
  }, [router, pathname, searchParams])

  const base =
    saved && saved in SAVED_MESSAGES ? SAVED_MESSAGES[saved as SavedFlag] : null
  const notice: MutationNoticeState | null =
    base && dismissedKey !== saved
      ? {
          kind: "success",
          title: `${entityLabel}: ${base.title}`,
          description: base.description,
        }
      : null

  return (
    <MutationNotice
      notice={notice}
      onDismiss={() => {
        setDismissedKey(saved)
        clearFlag()
      }}
    />
  )
}
