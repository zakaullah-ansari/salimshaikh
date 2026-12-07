"use client"

import * as React from "react"
import { createContext, use, useCallback, useState } from "react"

import { MutationNotice, type MutationNoticeState } from "./mutation-feedback"

type PushNotice = (notice: MutationNoticeState) => void

const AdminNoticeContext = createContext<PushNotice | null>(null)

/** Enqueue a floating admin notice (success or error) from any CRUD component. */
export function useAdminNotice(): PushNotice {
  const push = use(AdminNoticeContext)
  if (!push) {
    throw new Error("useAdminNotice must be used inside <AdminNoticeProvider>")
  }
  return push
}

/**
 * Single workspace-level toast host mounted in `AdminLayout`.
 * Survives table → empty-state unmounts (e.g. deleting the last row) and
 * route transitions, and guarantees notices never stack on the same coordinates.
 */
export function AdminNoticeProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [notice, setNotice] = useState<MutationNoticeState | null>(null)
  const dismiss = useCallback(() => setNotice(null), [])

  return (
    <AdminNoticeContext value={setNotice}>
      {children}
      <MutationNotice notice={notice} onDismiss={dismiss} />
    </AdminNoticeContext>
  )
}
