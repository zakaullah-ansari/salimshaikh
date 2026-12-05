"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { useFormStatus } from "react-dom"
import { slugifyTitle } from "@workspace/schemas"
import { useCrudForm } from "./form-shell"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"
import { CircleAlertIcon, Loader2Icon, RotateCcwIcon } from "lucide-react"

export type { CrudActionState } from "./types"
import type { CrudActionState } from "./types"

/** Accessible error summary for `useActionState` forms (`form [role="alert"]`). */
export function FormAlert({ state }: { state: CrudActionState }) {
  if (!state || state.ok) return null
  return (
    <Alert variant="destructive" role="alert" tabIndex={-1} data-form-alert>
      <CircleAlertIcon aria-hidden="true" />
      <AlertTitle>{state.error}</AlertTitle>
      <AlertDescription>
        Reference: <code>{state.correlationId}</code>
      </AlertDescription>
    </Alert>
  )
}

/** Builds matching `aria-describedby` IDs for hint + error text. */
export function describedByIds(
  id: string,
  options: { hint?: boolean; error?: boolean } = {}
): string | undefined {
  const ids = [
    options.hint ? `${id}-hint` : null,
    options.error ? `${id}-error` : null,
  ].filter(Boolean)
  return ids.length > 0 ? ids.join(" ") : undefined
}

export function FormField({
  id,
  label,
  required = false,
  optional = false,
  hint,
  error,
  className,
  children,
}: {
  id: string
  label: string
  required?: boolean
  optional?: boolean
  hint?: string
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      data-slot="form-field"
      className={cn("flex flex-col gap-2", className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {required ? (
            <>
              {" "}
              <span aria-hidden="true" className="text-destructive-strong">
                *
              </span>
              <span className="sr-only"> (required)</span>
            </>
          ) : null}
        </Label>
        {optional && !required ? (
          <span className="text-xs text-muted-foreground">Optional</span>
        ) : null}
      </div>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          className="text-xs font-medium text-destructive-strong"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}

type PendingButtonProps = React.ComponentProps<typeof Button> & {
  pendingLabel?: string
  /** External pending flag when using `useTransition` outside a `<form>`. */
  isPending?: boolean
}

export function PendingSubmitButton({
  children,
  pendingLabel,
  isPending,
  disabled,
  type = "submit",
  className,
  ...props
}: PendingButtonProps) {
  const { pending: formPending } = useFormStatus()
  const pending = isPending ?? formPending
  return (
    <Button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn("cursor-pointer rounded-full", className)}
      {...props}
    >
      {pending ? (
        <>
          <Loader2Icon
            className="motion-safe:animate-spin"
            aria-hidden="true"
          />
          {pendingLabel ?? "Saving…"}
        </>
      ) : (
        children
      )}
    </Button>
  )
}

/** Warns before tab/browser close while a form has unsaved edits. */
export function useUnsavedChangesWarning(isDirty: boolean): void {
  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isDirty])
}

/**
 * Slug field that auto-derives from a watched title until manually edited.
 * Submits via a single hidden input so FormData never contains duplicates.
 */
export function SlugField({
  id = "slug",
  name = "slug",
  sourceTitle,
  defaultValue = "",
  error,
  hint = "Lowercase URL path segment. Auto-syncs with the title until edited.",
}: {
  id?: string
  name?: string
  /** Defaults to the live title from `<CrudForm>`. */
  sourceTitle?: string
  defaultValue?: string
  error?: string
  hint?: string
}) {
  const form = useCrudForm()
  const watchedTitle = sourceTitle ?? form.title
  const [manualValue, setManualValue] = useState(defaultValue)
  const [isManual, setIsManual] = useState(Boolean(defaultValue))
  const autoValue = watchedTitle.trim() ? slugifyTitle(watchedTitle) : ""
  const value = isManual ? manualValue : autoValue

  return (
    <FormField
      id={id}
      label="Slug"
      required
      hint={
        isManual ? "Custom slug. Reset to sync with the title again." : hint
      }
      error={error}
    >
      <input type="hidden" name={name} value={value} />
      <div className="flex gap-2">
        <Input
          id={id}
          value={value}
          onChange={(event) => {
            setIsManual(true)
            setManualValue(event.target.value)
          }}
          maxLength={160}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedByIds(id, {
            hint: true,
            error: Boolean(error),
          })}
          className="font-mono text-xs sm:text-sm"
        />
        {isManual ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Reset slug to match title"
            title="Reset slug to match title"
            onClick={() => setIsManual(false)}
            className="shrink-0 cursor-pointer rounded-xl"
          >
            <RotateCcwIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </FormField>
  )
}
