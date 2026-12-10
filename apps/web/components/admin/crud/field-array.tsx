"use client"

import * as React from "react"
import { useId, useRef, useState } from "react"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"
import { cn } from "@workspace/ui/lib/utils"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

import { describedByIds } from "./form-primitives"
import { useCrudForm } from "./form-shell"

interface ArrayRow<T> {
  key: string
  value: T
}

export interface FieldArrayRenderContext<T> {
  index: number
  item: T
  /** FormData name: `${prefix}.${index}.${field}` (matches `decodeFieldArray`). */
  nameFor: (field: keyof T & string) => string
  /** DOM id: `${prefix}-${index}-${field}` (CSS-selector safe). */
  idFor: (field: keyof T & string) => string
  errorFor: (field: keyof T & string) => string | undefined
  update: (patch: Partial<T>) => void
}

export interface FieldArrayProps<T> {
  /** FormData array prefix, e.g. `"socials"`. */
  name: string
  /** Accessible section label, e.g. `"Social links"`. */
  label: string
  /** Singular item noun for button labels, e.g. `"link"`. */
  itemLabel: string
  description?: string
  initialItems: readonly T[]
  maxItems: number
  createItem: (index: number) => T
  /** Short human label used in Move/Remove accessible names & announcements. */
  getItemTitle: (item: T, index: number) => string
  renderFields: (ctx: FieldArrayRenderContext<T>) => React.ReactNode
}

/**
 * Controlled repeater for JSON object arrays (`Profile.socials`, etc.).
 * - Stable row keys (never array index) so edits/focus never jump on remove/move.
 * - Add / Remove / Move up / Move down all mark `<CrudForm>` dirty and announce
 *   changes via a polite live region.
 * - Inputs submit `<prefix>.<index>.<field>` for `decodeFieldArray` and surface
 *   exact Zod dot-path errors (`socials.0.href`) with `aria-invalid` + focus.
 */
export function FieldArray<T>({
  name,
  label,
  itemLabel,
  description,
  initialItems,
  maxItems,
  createItem,
  getItemTitle,
  renderFields,
}: FieldArrayProps<T>) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const { fieldErrors, setIsDirty } = useCrudForm()
  const counterRef = useRef(initialItems.length)
  const [rows, setRows] = useState<ArrayRow<T>[]>(() =>
    initialItems.map((value, index) => ({
      key: `${instanceId}-init-${index}`,
      value,
    }))
  )
  const [announcement, setAnnouncement] = useState("")
  const addButtonRef = useRef<HTMLButtonElement | null>(null)
  const listId = `${instanceId}-${name}-list`
  const arrayError = fieldErrors?.[name]?.[0]
  const atLimit = rows.length >= maxItems

  function nextKey(): string {
    counterRef.current += 1
    return `${instanceId}-row-${counterRef.current}`
  }

  function focusRowControl(rowKey: string, preferredAction?: string) {
    requestAnimationFrame(() => {
      const scope = document.querySelector<HTMLElement>(
        `[data-array-row="${rowKey}"]`
      )
      if (!scope) {
        addButtonRef.current?.focus()
        return
      }
      const target = preferredAction
        ? scope.querySelector<HTMLElement>(
            `[data-row-action="${preferredAction}"]:not(:disabled)`
          )
        : null
      const fallback =
        // Base UI Select renders its form input as visually-hidden type="text"
        // (aria-hidden / tabindex=-1), which cannot receive focus.
        scope.querySelector<HTMLElement>(
          "input:not([type='hidden']):not([aria-hidden='true']):not([tabindex='-1']), textarea:not([aria-hidden='true'])"
        ) ??
        scope.querySelector<HTMLElement>(
          "button[role='combobox'], button[aria-haspopup='listbox'], select"
        ) ??
        scope.querySelector<HTMLElement>("[data-row-action]:not(:disabled)")
      ;(target ?? fallback)?.focus()
    })
  }

  function updateAt(index: number, patch: Partial<T>) {
    setRows((prev) =>
      prev.map((row, i) =>
        i === index ? { ...row, value: { ...row.value, ...patch } } : row
      )
    )
    setIsDirty(true)
  }

  function addItem() {
    if (atLimit) return
    const value = createItem(rows.length)
    const key = nextKey()
    const position = rows.length + 1
    setRows((prev) => [...prev, { key, value }])
    setIsDirty(true)
    setAnnouncement(`Added ${itemLabel} ${position}.`)
    focusRowControl(key)
  }

  function removeAt(index: number) {
    const removed = rows[index]
    if (!removed) return
    const title = getItemTitle(removed.value, index)
    const neighbor = rows[index + 1] ?? rows[index - 1] ?? null
    setRows((prev) => prev.filter((_, i) => i !== index))
    setIsDirty(true)
    setAnnouncement(`Removed ${itemLabel} "${title}".`)
    if (neighbor) focusRowControl(neighbor.key, "remove")
    else requestAnimationFrame(() => addButtonRef.current?.focus())
  }

  function moveAt(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= rows.length) return
    const moving = rows[index]
    if (!moving) return
    const title = getItemTitle(moving.value, index)
    const action = delta === -1 ? "up" : "down"
    setRows((prev) => {
      const next = [...prev]
      const a = next[index]!
      next[index] = next[target]!
      next[target] = a
      return next
    })
    setIsDirty(true)
    setAnnouncement(`Moved "${title}" to position ${target + 1}.`)
    focusRowControl(moving.key, action)
  }

  return (
    <section
      aria-labelledby={`${listId}-heading`}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3
            id={`${listId}-heading`}
            className="font-heading text-sm font-semibold"
          >
            {label}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground tabular-nums">
              ({rows.length}/{maxItems})
            </span>
          </h3>
          {description ? (
            <p className="text-xs text-pretty text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        <Button
          ref={addButtonRef}
          type="button"
          variant="outline"
          size="sm"
          onClick={addItem}
          disabled={atLimit}
          title={
            atLimit ? `Maximum ${maxItems} ${label.toLowerCase()}` : undefined
          }
          className="shrink-0 cursor-pointer rounded-full"
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Add {itemLabel}
        </Button>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      {arrayError ? (
        <p role="alert" className="text-xs font-medium text-destructive-strong">
          {arrayError}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
          No {label.toLowerCase()} yet. Use “Add {itemLabel}” to create one, or
          leave empty to hide this block.
        </p>
      ) : (
        <ol id={listId} className="flex flex-col gap-3">
          {rows.map((row, index) => {
            const title = getItemTitle(row.value, index)
            return (
              <li
                key={row.key}
                data-array-row={row.key}
                className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-muted/20 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <GripVerticalIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground/60"
                    />
                    <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate text-xs font-medium text-foreground/80">
                      {title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      data-row-action="up"
                      disabled={index === 0}
                      onClick={() => moveAt(index, -1)}
                      aria-label={`Move ${itemLabel} ${index + 1} (${title}) up`}
                      title="Move up"
                      className="cursor-pointer rounded-full"
                    >
                      <ArrowUpIcon aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      data-row-action="down"
                      disabled={index === rows.length - 1}
                      onClick={() => moveAt(index, 1)}
                      aria-label={`Move ${itemLabel} ${index + 1} (${title}) down`}
                      title="Move down"
                      className="cursor-pointer rounded-full"
                    >
                      <ArrowDownIcon aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      data-row-action="remove"
                      onClick={() => removeAt(index)}
                      aria-label={`Remove ${itemLabel} ${index + 1} (${title})`}
                      title={`Remove ${itemLabel}`}
                      className="cursor-pointer rounded-full text-destructive-strong hover:bg-destructive/10"
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {renderFields({
                  index,
                  item: row.value,
                  nameFor: (field) => `${name}.${index}.${field}`,
                  idFor: (field) => `${instanceId}-${name}-${index}-${field}`,
                  errorFor: (field) =>
                    fieldErrors?.[`${name}.${index}.${field}`]?.[0],
                  update: (patch) => updateAt(index, patch),
                })}
              </li>
            )
          })}
        </ol>
      )}

      {atLimit ? (
        <p className="text-xs text-muted-foreground">
          Maximum of {maxItems} {label.toLowerCase()} reached. Remove one to add
          another.
        </p>
      ) : null}
    </section>
  )
}

/** Controlled subfield helpers bound to `FieldArrayRenderContext`. */
export function ArrayTextField<T>({
  ctx,
  field,
  label,
  required = false,
  placeholder,
  maxLength,
  hint,
  multiline = false,
  rows = 2,
  type = "text",
  spellCheck = false,
  className,
}: {
  ctx: FieldArrayRenderContext<T>
  field: keyof T & string
  label: string
  required?: boolean
  placeholder?: string
  maxLength?: number
  hint?: string
  multiline?: boolean
  rows?: number
  type?: "text" | "url" | "email"
  spellCheck?: boolean
  className?: string
}) {
  const id = ctx.idFor(field)
  const error = ctx.errorFor(field)
  const raw = ctx.item[field]
  const value = typeof raw === "string" ? raw : ""
  const describedBy = describedByIds(id, {
    hint: Boolean(hint),
    error: Boolean(error),
  })

  function onChange(next: string) {
    ctx.update({ [field]: next } as Partial<T>)
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium">
          {label}
          {required ? (
            <span aria-hidden="true" className="text-destructive-strong">
              {" "}
              *
            </span>
          ) : null}
        </Label>
        {!required ? (
          <span className="text-[11px] text-muted-foreground">Optional</span>
        ) : null}
      </div>
      {multiline ? (
        <Textarea
          id={id}
          name={ctx.nameFor(field)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          data-controlled="true"
          rows={rows}
          spellCheck={spellCheck}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className="min-h-0 text-sm"
        />
      ) : (
        <Input
          id={id}
          name={ctx.nameFor(field)}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          data-controlled="true"
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={spellCheck}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className="text-sm"
        />
      )}
      {hint ? (
        <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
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

export function ArrayEnumField<T, V extends string>({
  ctx,
  field,
  label,
  items,
}: {
  ctx: FieldArrayRenderContext<T>
  field: keyof T & string
  label: string
  items: Record<V, string>
}) {
  const id = ctx.idFor(field)
  const error = ctx.errorFor(field)
  const value = ctx.item[field] as V
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label id={`${id}-label`} className="text-xs font-medium">
        {label}
      </Label>
      <Select<V>
        name={ctx.nameFor(field)}
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next !== null) ctx.update({ [field]: next } as Partial<T>)
        }}
      >
        <SelectTrigger
          id={id}
          aria-labelledby={`${id}-label`}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedByIds(id, { error: Boolean(error) })}
          className="w-full cursor-pointer"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(items) as V[]).map((key) => (
            <SelectItem key={key} value={key}>
              {items[key]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
