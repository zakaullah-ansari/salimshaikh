"use client"

import * as React from "react"
import {
  createContext,
  use,
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import type { Status } from "@workspace/schemas"
import { cn } from "@workspace/ui/lib/utils"

import { FormAlert, type CrudActionState } from "./form-primitives"
import { UnsavedChangesGuard } from "./unsaved-changes-guard"
import type { CrudFormAction } from "./types"

export interface CrudFormContextValue {
  state: CrudActionState
  fieldErrors: Record<string, string[]> | undefined
  /** Live value of the watched title input (drives `SlugField`). */
  title: string
  setTitle: (value: string) => void
  isDirty: boolean
  setIsDirty: (dirty: boolean) => void
  status: Status
  setStatus: (status: Status) => void
  markClean: () => void
}

const CrudFormContext = createContext<CrudFormContextValue | null>(null)

export function useCrudForm(): CrudFormContextValue {
  const context = use(CrudFormContext)
  if (!context) {
    throw new Error("useCrudForm must be used inside <CrudForm>.")
  }
  return context
}

export interface CrudFormProps<
  TState extends CrudActionState = CrudActionState,
> {
  action: CrudFormAction<TState>
  defaultStatus?: Status
  defaultTitle?: string
  /** Input `name` watched for live slug derivation (default `"title"`). */
  titleFieldName?: string
  /** When true, wrap children in a 2-col main + sticky sidebar grid. */
  withSidebar?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * Shared create/edit form shell:
 * - `useActionState` + error summary + first-invalid-field focus
 * - Dirty tracking + `beforeunload` + cancel-link discard confirmation
 * - Live title context for auto-derived slugs
 * - Controlled status via `formSidebar` (or hidden default status input)
 */
export function CrudForm<TState extends CrudActionState = CrudActionState>({
  action,
  defaultStatus = "DRAFT",
  defaultTitle = "",
  titleFieldName = "title",
  withSidebar = true,
  className,
  children,
}: CrudFormProps<TState>) {
  const formRef = useRef<HTMLFormElement | null>(null)
  const [state, formAction] = useActionState<TState, FormData>(
    action,
    null as Awaited<TState>
  )
  const [title, setTitle] = useState(defaultTitle)
  const [status, setStatus] = useState<Status>(defaultStatus)
  const [isDirty, setIsDirty] = useState(false)
  const handledStateRef = useRef<CrudActionState>(null)
  const submittedSnapshotRef = useRef<FormData | null>(null)

  useEffect(() => {
    if (!state || state.ok || handledStateRef.current === state) return
    handledStateRef.current = state
    const form = formRef.current
    if (!form) return

    // React 19 resets uncontrolled inputs to defaultValue after useActionState;
    // restore the user's submitted edits before focusing the first error.
    const snapshot = submittedSnapshotRef.current
    if (snapshot) {
      for (const element of Array.from(form.elements)) {
        const isTextLike =
          element instanceof HTMLTextAreaElement ||
          element instanceof HTMLSelectElement ||
          (element instanceof HTMLInputElement &&
            ![
              "hidden",
              "radio",
              "checkbox",
              "file",
              "submit",
              "button",
            ].includes(element.type))
        if (
          !isTextLike ||
          !element.name ||
          element.dataset.controlled === "true"
        ) {
          continue
        }
        const submitted = snapshot.get(element.name)
        if (typeof submitted === "string" && element.value !== submitted) {
          element.value = submitted
        }
      }
    }

    const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    const target =
      invalid ?? form.querySelector<HTMLElement>("[data-form-alert]")
    target?.focus()
  }, [state])

  const markClean = useCallback(() => setIsDirty(false), [])
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined

  const contextValue: CrudFormContextValue = {
    state,
    fieldErrors,
    title,
    setTitle,
    isDirty,
    setIsDirty,
    status,
    setStatus,
    markClean,
  }

  function handleFormInput(event: React.FormEvent<HTMLFormElement>) {
    setIsDirty(true)
    const target = event.target as HTMLInputElement | HTMLTextAreaElement
    const isTextControl =
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLInputElement && target.type !== "hidden")
    if (isTextControl && target.name === titleFieldName) {
      setTitle(target.value)
    }
  }

  return (
    <CrudFormContext.Provider value={contextValue}>
      <form
        ref={formRef}
        action={formAction}
        noValidate
        onSubmitCapture={(event) => {
          submittedSnapshotRef.current = new FormData(event.currentTarget)
        }}
        onInput={handleFormInput}
        onChange={() => setIsDirty(true)}
        className={cn("flex flex-col gap-6", className)}
      >
        <FormAlert state={state} />
        {fieldErrors?._form?.[0] ? (
          <p
            className="text-sm font-medium text-destructive-strong"
            role="alert"
          >
            {fieldErrors._form[0]}
          </p>
        ) : null}

        <div
          className={cn(
            withSidebar &&
              "grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]"
          )}
        >
          {children}
        </div>
      </form>

      <UnsavedChangesGuard
        isDirty={isDirty}
        onDiscard={() => setIsDirty(false)}
      />
    </CrudFormContext.Provider>
  )
}
