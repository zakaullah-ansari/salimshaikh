"use client"

import * as React from "react"
import { useState } from "react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Textarea } from "@workspace/ui/components/textarea"
import { cn } from "@workspace/ui/lib/utils"
import { ArchiveIcon } from "lucide-react"

import { FormField, SlugField, describedByIds } from "./form-primitives"
import { useCrudForm } from "./form-shell"
import { MediaReferenceField } from "./media-reference-field"

/** Formats a Date / ISO string into `YYYY-MM-DD` for `<input type="date">` (UTC). */
export function toDateInputValue(
  value: Date | string | null | undefined
): string {
  if (!value) return ""
  const date = typeof value === "string" ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10)
}

/** Live archived-state banner driven by `CrudForm` context. */
export function ArchivedNotice({ entityLabel }: { entityLabel: string }) {
  const { status } = useCrudForm()
  if (status !== "ARCHIVED") return null
  const singular = entityLabel.toLowerCase()
  return (
    <Alert className="border-amber-600/30 bg-amber-500/10">
      <ArchiveIcon aria-hidden="true" />
      <AlertTitle>This {singular} is archived</AlertTitle>
      <AlertDescription>
        You can update its details while it stays archived. To publish it again,
        restore it to drafts from the list first.
      </AlertDescription>
    </Alert>
  )
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={cn("rounded-3xl bg-card/80 shadow-none", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">{children}</CardContent>
    </Card>
  )
}

interface BoundFieldBase {
  /** FormData key AND field-error key (`useCrudForm().fieldErrors[name]`). */
  name: string
  label: string
  hint?: string
  required?: boolean
  optional?: boolean
  className?: string
}

export function TextField({
  name,
  label,
  hint,
  required = false,
  optional,
  className,
  defaultValue,
  ...inputProps
}: BoundFieldBase &
  Omit<React.ComponentProps<typeof Input>, "id" | "name" | "defaultValue"> & {
    defaultValue?: string | number | null
  }) {
  const { fieldErrors } = useCrudForm()
  const error = fieldErrors?.[name]?.[0]
  const showOptional = optional ?? (!required && !hint)
  return (
    <FormField
      id={name}
      label={label}
      required={required}
      optional={showOptional}
      hint={hint}
      error={error}
      className={className}
    >
      <Input
        id={name}
        name={name}
        required={required}
        defaultValue={defaultValue ?? ""}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedByIds(name, {
          hint: Boolean(hint),
          error: Boolean(error),
        })}
        {...inputProps}
      />
    </FormField>
  )
}

export function TextareaField({
  name,
  label,
  hint,
  required = false,
  optional,
  className,
  defaultValue,
  ...textareaProps
}: BoundFieldBase &
  Omit<
    React.ComponentProps<typeof Textarea>,
    "id" | "name" | "defaultValue"
  > & {
    defaultValue?: string | null
  }) {
  const { fieldErrors } = useCrudForm()
  const error = fieldErrors?.[name]?.[0]
  const showOptional = optional ?? !required
  return (
    <FormField
      id={name}
      label={label}
      required={required}
      optional={showOptional}
      hint={hint}
      error={error}
      className={className}
    >
      <Textarea
        id={name}
        name={name}
        required={required}
        defaultValue={defaultValue ?? ""}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedByIds(name, {
          hint: Boolean(hint),
          error: Boolean(error),
        })}
        {...textareaProps}
      />
    </FormField>
  )
}

export function DateField({
  name,
  label,
  hint,
  required = false,
  optional,
  className,
  value,
  disabled,
  min,
  max,
}: BoundFieldBase & {
  value?: Date | string | null
  disabled?: boolean
  min?: string
  max?: string
}) {
  return (
    <TextField
      name={name}
      type="date"
      label={label}
      hint={hint}
      required={required}
      optional={optional ?? !required}
      className={className}
      defaultValue={toDateInputValue(value)}
      disabled={disabled}
      min={min}
      max={max}
    />
  )
}

export function EnumSelectField<T extends string>({
  name,
  label,
  items,
  defaultValue,
  hint,
  required = true,
  optional,
  className,
  placeholder = "Select an option",
}: BoundFieldBase & {
  items: Record<T, string>
  defaultValue: T
  placeholder?: string
}) {
  const { fieldErrors } = useCrudForm()
  const error = fieldErrors?.[name]?.[0]
  const [selected, setSelected] = useState<T>(defaultValue)
  return (
    <FormField
      id={name}
      label={label}
      required={required}
      optional={optional ?? !required}
      hint={hint}
      error={error}
      className={className}
    >
      <Select<T>
        name={name}
        items={items}
        value={selected}
        onValueChange={(value) => {
          if (value !== null) setSelected(value)
        }}
      >
        <SelectTrigger
          id={name}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedByIds(name, {
            hint: Boolean(hint),
            error: Boolean(error),
          })}
          className="w-full cursor-pointer"
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(items) as T[]).map((key) => (
            <SelectItem key={key} value={key}>
              {items[key]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  )
}

export function CheckboxCard({
  name,
  label,
  description,
  defaultChecked = false,
  onCheckedChange,
}: {
  name: string
  label: string
  description?: string
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
}) {
  const { fieldErrors } = useCrudForm()
  const error = fieldErrors?.[name]?.[0]
  const [checked, setChecked] = useState(defaultChecked)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3 rounded-2xl border bg-muted/30 p-4">
        <input type="hidden" name={name} value={checked ? "true" : "false"} />
        <Checkbox
          id={name}
          checked={checked}
          onCheckedChange={(next) => {
            const value = next === true
            setChecked(value)
            onCheckedChange?.(value)
          }}
          className="mt-0.5 cursor-pointer"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedByIds(name, {
            hint: Boolean(description),
            error: Boolean(error),
          })}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor={name} className="cursor-pointer">
            {label}
          </Label>
          {description ? (
            <p id={`${name}-hint`} className="text-xs text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {error ? (
        <p
          id={`${name}-error`}
          className="text-xs font-medium text-destructive-strong"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Slug input bound to `CrudForm`'s live title + `fieldErrors.slug`. */
export function BoundSlugField({
  defaultValue = "",
  hint,
}: {
  defaultValue?: string
  hint?: string
}) {
  const { fieldErrors } = useCrudForm()
  return (
    <SlugField
      defaultValue={defaultValue}
      error={fieldErrors?.slug?.[0]}
      hint={hint}
    />
  )
}

/** Optional visual Media Library slot for content modules (cover / certificate). */
export function OptionalMediaInput({
  name,
  value,
}: {
  name: "coverMediaId" | "mediaId"
  value?: string | null
}) {
  const isCover = name === "coverMediaId"
  return (
    <MediaReferenceField
      name={name}
      label={isCover ? "Cover image" : "Certificate image or PDF"}
      kindLabel={
        isCover
          ? "JPG, PNG, WebP, or AVIF image"
          : "JPG, PNG, WebP, AVIF image, or PDF"
      }
      defaultValue={value}
    />
  )
}
