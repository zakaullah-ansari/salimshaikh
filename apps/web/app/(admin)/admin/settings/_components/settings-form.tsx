"use client"

import { useState } from "react"
import type { SettingsFormState } from "@workspace/actions/settings"
import type { Settings, SettingsInput } from "@workspace/schemas"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Textarea } from "@workspace/ui/components/textarea"
import { cn } from "@workspace/ui/lib/utils"

import { FormSection } from "@/components/admin/crud/fields"
import { describedByIds } from "@/components/admin/crud/form-primitives"
import { useCrudForm } from "@/components/admin/crud/form-shell"
import { MediaReferenceField } from "@/components/admin/crud/media-reference-field"
import { SingletonForm } from "@/components/admin/crud/singleton-form"

function safeHost(value: string): string {
  try {
    const url = new URL(value)
    return `${url.host}${url.pathname === "/" ? "" : url.pathname}`
  } catch {
    return value.trim() || "example.com"
  }
}

function ControlledSeoField({
  name,
  label,
  value,
  onValueChange,
  maxLength,
  recommendedMax,
  required = false,
  multiline = false,
  hint,
  placeholder,
  mono = false,
}: {
  name: keyof SettingsInput & string
  label: string
  value: string
  onValueChange: (next: string) => void
  maxLength: number
  recommendedMax?: number
  required?: boolean
  multiline?: boolean
  hint?: string
  placeholder?: string
  mono?: boolean
}) {
  const { fieldErrors } = useCrudForm()
  const error = fieldErrors?.[name]?.[0]
  const overRecommended =
    recommendedMax !== undefined && value.trim().length > recommendedMax
  const countId = `${name}-count`
  const describedBy = [
    describedByIds(name, { hint: Boolean(hint), error: Boolean(error) }),
    countId,
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Label htmlFor={name}>
          {label}
          {required ? (
            <>
              {" "}
              <span aria-hidden="true" className="text-destructive-strong">
                *
              </span>
              <span className="sr-only"> (required)</span>
            </>
          ) : (
            <span className="ms-2 text-xs font-normal text-muted-foreground">
              Optional
            </span>
          )}
        </Label>
        <span
          id={countId}
          className={cn(
            "text-xs tabular-nums",
            overRecommended
              ? "font-medium text-amber-800 dark:text-amber-300"
              : "text-muted-foreground"
          )}
        >
          {value.length}/{maxLength}
          {overRecommended ? ` · may truncate past ~${recommendedMax}` : ""}
        </span>
      </div>
      {multiline ? (
        <Textarea
          id={name}
          name={name}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          data-controlled="true"
          rows={4}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
        />
      ) : (
        <Input
          id={name}
          name={name}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          data-controlled="true"
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={!mono}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(mono && "font-mono text-xs sm:text-sm")}
        />
      )}
      {hint ? (
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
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

export function SettingsForm({
  item,
  values,
  action,
}: {
  item: Settings | null
  values: SettingsInput
  action: (
    prev: SettingsFormState,
    formData: FormData
  ) => Promise<SettingsFormState>
}) {
  const [seoTitle, setSeoTitle] = useState(values.seoTitle)
  const [seoDescription, setSeoDescription] = useState(values.seoDescription)
  const [siteUrl, setSiteUrl] = useState(values.siteUrl)
  const [analyticsId, setAnalyticsId] = useState(values.analyticsId ?? "")

  return (
    <SingletonForm<SettingsFormState>
      action={action}
      basePath="/admin/settings"
      entityLabel="SEO settings"
      status={item?.status ?? "PUBLISHED"}
      expectedUpdatedAt={item?.updatedAt.toISOString() ?? ""}
      updatedAt={item?.updatedAt}
      showVisibility={false}
      cardTitle="Site configuration"
      cardDescription="Applies to default metadata, canonical URLs, Open Graph, and Person JSON-LD once public binding ships in Step 11."
      saveLabel="Save settings"
      savePendingLabel="Saving settings…"
    >
      <SettingsFields
        values={values}
        seoTitle={seoTitle}
        setSeoTitle={setSeoTitle}
        seoDescription={seoDescription}
        setSeoDescription={setSeoDescription}
        siteUrl={siteUrl}
        setSiteUrl={setSiteUrl}
        analyticsId={analyticsId}
        setAnalyticsId={setAnalyticsId}
      />
    </SingletonForm>
  )
}

function SettingsFields({
  values,
  seoTitle,
  setSeoTitle,
  seoDescription,
  setSeoDescription,
  siteUrl,
  setSiteUrl,
  analyticsId,
  setAnalyticsId,
}: {
  values: SettingsInput
  seoTitle: string
  setSeoTitle: (next: string) => void
  seoDescription: string
  setSeoDescription: (next: string) => void
  siteUrl: string
  setSiteUrl: (next: string) => void
  analyticsId: string
  setAnalyticsId: (next: string) => void
}) {
  const { setIsDirty } = useCrudForm()
  return (
    <>
      <FormSection
        title="Canonical site URL & analytics"
        description="Public origin used for sitemap, canonical links, and absolute Open Graph URLs."
      >
        <ControlledSeoField
          name="siteUrl"
          label="Site URL"
          value={siteUrl}
          onValueChange={(next) => {
            setSiteUrl(next)
            setIsDirty(true)
          }}
          maxLength={2048}
          required
          mono
          placeholder="https://salimshaikh.example"
          hint="http:// or https:// only; trailing slashes are normalized on save."
        />
        <ControlledSeoField
          name="analyticsId"
          label="Analytics measurement / tag ID"
          value={analyticsId}
          onValueChange={(next) => {
            setAnalyticsId(next)
            setIsDirty(true)
          }}
          maxLength={80}
          mono
          placeholder="G-XXXXXXXXXX"
          hint="Letters, numbers, hyphens, and underscores only. Leave blank to disable analytics."
        />
      </FormSection>

      <FormSection
        title="Search & social metadata"
        description="Default title and description. Titles beyond ~60 chars and descriptions beyond ~160 chars are often truncated by search engines."
      >
        <ControlledSeoField
          name="seoTitle"
          label="SEO title"
          value={seoTitle}
          onValueChange={(next) => {
            setSeoTitle(next)
            setIsDirty(true)
          }}
          maxLength={120}
          recommendedMax={60}
          required
        />
        <ControlledSeoField
          name="seoDescription"
          label="SEO description"
          value={seoDescription}
          onValueChange={(next) => {
            setSeoDescription(next)
            setIsDirty(true)
          }}
          maxLength={320}
          recommendedMax={160}
          required
          multiline
        />
        <MediaReferenceField
          name="ogImageMediaId"
          label="Open Graph share image"
          kindLabel="1200×630 image (JPG, PNG, WebP, or AVIF)"
          defaultValue={values.ogImageMediaId}
        />

        <div
          aria-label="Search result preview"
          className="flex flex-col gap-1 rounded-2xl border bg-muted/30 p-4"
        >
          <span className="text-xs font-medium text-muted-foreground">
            Search preview (approximate)
          </span>
          <span className="truncate text-xs text-muted-foreground" dir="ltr">
            {safeHost(siteUrl)}
          </span>
          <span className="line-clamp-1 text-base font-medium break-words text-primary-strong">
            {seoTitle.trim() || "SEO title"}
          </span>
          <p className="line-clamp-2 text-xs text-pretty text-muted-foreground">
            {seoDescription.trim() || "SEO description"}
          </p>
        </div>
      </FormSection>

      <Card size="sm" className="rounded-3xl bg-card/60 shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Robots & admin indexing</CardTitle>
          <CardDescription>
            <code className="font-mono text-foreground/80">/admin</code> and{" "}
            <code className="font-mono text-foreground/80">/login</code> always
            send{" "}
            <code className="font-mono text-foreground/80">
              noindex, nofollow, nocache
            </code>{" "}
            metadata regardless of these public SEO settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Recommended Open Graph image size is 1200×630. Alt text is managed on
          the media record in the Media Library.
        </CardContent>
      </Card>
    </>
  )
}
