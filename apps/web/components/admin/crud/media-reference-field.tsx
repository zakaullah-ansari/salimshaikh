"use client"

import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { CheckIcon, CopyIcon, XIcon } from "lucide-react"

import { describedByIds } from "./form-primitives"
import { useCrudForm } from "./form-shell"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Interim controlled Media FK slot (Step 8 swaps in the Media Library picker).
 * Submits the UUID (or `""` when cleared) so server decoders normalize to null;
 * existence, soft-delete state, and MIME kind are enforced by the service.
 */
export function MediaReferenceField({
  name,
  label,
  kindLabel,
  defaultValue,
  hint,
}: {
  name: "avatarMediaId" | "resumeMediaId" | "ogImageMediaId"
  label: string
  kindLabel: string
  defaultValue?: string | null
  hint?: string
}) {
  const { fieldErrors, setIsDirty } = useCrudForm()
  const [value, setValue] = useState(defaultValue ?? "")
  const [copied, setCopied] = useState(false)
  const error = fieldErrors?.[name]?.[0]
  const trimmed = value.trim()
  const looksValid = trimmed === "" || UUID_PATTERN.test(trimmed)
  const formatError =
    !looksValid && !error
      ? "Enter a media UUID (or clear the field)."
      : undefined
  const shownError = error ?? formatError
  const help = hint ?? `Optional ${kindLabel} from Media Library.`

  async function copyId() {
    if (!trimmed) return
    try {
      await navigator.clipboard.writeText(trimmed)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard unavailable: input remains selectable.
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={name}>{label}</Label>
        <span className="text-xs text-muted-foreground">Optional</span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Input
          id={name}
          name={name}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setIsDirty(true)
          }}
          data-controlled="true"
          placeholder={`${kindLabel} media UUID`}
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          aria-invalid={Boolean(shownError) || undefined}
          aria-describedby={describedByIds(name, {
            hint: true,
            error: Boolean(shownError),
          })}
          className="min-w-0 flex-1 font-mono text-xs"
        />
        {trimmed ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={copyId}
              aria-label={
                copied ? `${label} ID copied` : `Copy ${label.toLowerCase()} ID`
              }
              className="shrink-0 cursor-pointer rounded-full"
            >
              {copied ? (
                <CheckIcon aria-hidden="true" className="text-primary-strong" />
              ) : (
                <CopyIcon aria-hidden="true" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setValue("")
                setIsDirty(true)
              }}
              aria-label={`Clear ${label.toLowerCase()}`}
              className="shrink-0 cursor-pointer rounded-full"
            >
              <XIcon aria-hidden="true" />
            </Button>
          </>
        ) : null}
      </div>
      <p id={`${name}-hint`} className="text-xs text-muted-foreground">
        {help} Visual picker arrives with Step 8.
      </p>
      {shownError ? (
        <p
          id={`${name}-error`}
          className="text-xs font-medium text-destructive-strong"
        >
          {shownError}
        </p>
      ) : null}
    </div>
  )
}
