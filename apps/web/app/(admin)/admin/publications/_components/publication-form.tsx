"use client"

import { useState } from "react"
import {
  PUBLICATION_TYPES,
  type Publication,
  type PublicationType,
} from "@workspace/schemas"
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
import { ArchiveIcon } from "lucide-react"

import {
  FormField,
  SlugField,
  describedByIds,
} from "@/components/admin/crud/form-primitives"
import { CrudForm, useCrudForm } from "@/components/admin/crud/form-shell"
import { FormSidebar } from "@/components/admin/crud/form-sidebar"
import type { PublicationFormState } from "@workspace/actions/publications"

const TYPE_LABELS: Record<PublicationType, string> = {
  JOURNAL: "Journal article",
  CONFERENCE: "Conference paper",
  BOOK_CHAPTER: "Book chapter",
}

const CURRENT_YEAR = new Date().getFullYear()

function PublicationFields({ publication }: { publication?: Publication }) {
  const { fieldErrors } = useCrudForm()
  const [pubType, setPubType] = useState<PublicationType>(
    publication?.type ?? "JOURNAL"
  )
  const [isReview, setIsReview] = useState<boolean>(
    publication?.isReview ?? false
  )

  const error = (field: string) => fieldErrors?.[field]?.[0]

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {publication?.status === "ARCHIVED" ? (
        <Alert className="border-amber-600/30 bg-amber-500/10">
          <ArchiveIcon aria-hidden="true" />
          <AlertTitle>This publication is archived</AlertTitle>
          <AlertDescription>
            You can update its metadata while it stays archived. To publish it
            again, restore it to drafts from the publications list first.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="rounded-3xl bg-card/80 shadow-none">
        <CardHeader>
          <CardTitle>Citation details</CardTitle>
          <CardDescription>
            Core bibliographic metadata shown on the public portfolio and in
            Scholar links.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <FormField
            id="title"
            label="Title"
            required
            error={error("title")}
            hint="Full publication title exactly as published (up to 400 characters)."
          >
            <Textarea
              id="title"
              name="title"
              rows={2}
              required
              maxLength={400}
              defaultValue={publication?.title ?? ""}
              placeholder="e.g. Development of optimized ensemble classifier for dengue fever prediction and recommendation system"
              aria-invalid={Boolean(error("title")) || undefined}
              aria-describedby={describedByIds("title", {
                hint: true,
                error: Boolean(error("title")),
              })}
            />
          </FormField>

          <SlugField
            defaultValue={publication?.slug ?? ""}
            error={error("slug")}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="type"
              label="Publication type"
              required
              error={error("type")}
            >
              <Select<PublicationType>
                name="type"
                value={pubType}
                onValueChange={(value) => {
                  if (value) setPubType(value)
                }}
              >
                <SelectTrigger
                  id="type"
                  aria-invalid={Boolean(error("type")) || undefined}
                  aria-describedby={describedByIds("type", {
                    error: Boolean(error("type")),
                  })}
                >
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {PUBLICATION_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {TYPE_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              id="year"
              label="Publication year"
              required
              error={error("year")}
              hint="Four-digit year (1900–2100)."
            >
              <Input
                id="year"
                name="year"
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                step={1}
                required
                defaultValue={publication?.year ?? CURRENT_YEAR}
                aria-invalid={Boolean(error("year")) || undefined}
                aria-describedby={describedByIds("year", {
                  hint: true,
                  error: Boolean(error("year")),
                })}
              />
            </FormField>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="venue"
              label="Journal / conference / book"
              required
              error={error("venue")}
            >
              <Input
                id="venue"
                name="venue"
                required
                maxLength={300}
                defaultValue={publication?.venue ?? ""}
                placeholder="Biomedical Signal Processing and Control"
                aria-invalid={Boolean(error("venue")) || undefined}
                aria-describedby={describedByIds("venue", {
                  error: Boolean(error("venue")),
                })}
              />
            </FormField>

            <FormField
              id="publisher"
              label="Publisher"
              optional
              error={error("publisher")}
            >
              <Input
                id="publisher"
                name="publisher"
                maxLength={200}
                defaultValue={publication?.publisher ?? ""}
                placeholder="Elsevier, Springer, IEEE…"
                aria-invalid={Boolean(error("publisher")) || undefined}
                aria-describedby={describedByIds("publisher", {
                  error: Boolean(error("publisher")),
                })}
              />
            </FormField>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border bg-muted/30 p-4">
            <input
              type="hidden"
              name="isReview"
              value={isReview ? "true" : "false"}
            />
            <Checkbox
              id="isReview"
              checked={isReview}
              onCheckedChange={(checked) => setIsReview(checked === true)}
              className="mt-0.5"
              aria-describedby="isReview-hint"
            />
            <div className="flex flex-col gap-1">
              <Label htmlFor="isReview" className="cursor-pointer">
                Review / survey article
              </Label>
              <p id="isReview-hint" className="text-xs text-muted-foreground">
                Displays a review badge on the public publication card.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl bg-card/80 shadow-none">
        <CardHeader>
          <CardTitle>Authors &amp; research topics</CardTitle>
          <CardDescription>
            Used for the topic filter chips on the public publications section.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <FormField
            id="authors"
            label="Authors"
            optional
            error={error("authors")}
            hint="One author per line (commas inside names are preserved, e.g. Shaikh, S. G.)."
          >
            <Textarea
              id="authors"
              name="authors"
              rows={3}
              defaultValue={publication?.authors.join("\n") ?? ""}
              placeholder={"Salim G. Shaikh\nCo-author name"}
              aria-invalid={Boolean(error("authors")) || undefined}
              aria-describedby={describedByIds("authors", {
                hint: true,
                error: Boolean(error("authors")),
              })}
            />
          </FormField>

          <FormField
            id="topics"
            label="Research topics"
            optional
            error={error("topics")}
            hint="Comma-separated (up to 20). Existing filters: Dengue Prediction, Recommender Systems, IoT & Wearables."
          >
            <Input
              id="topics"
              name="topics"
              defaultValue={publication?.topics.join(", ") ?? ""}
              placeholder="Dengue Prediction, Recommender Systems"
              aria-invalid={Boolean(error("topics")) || undefined}
              aria-describedby={describedByIds("topics", {
                hint: true,
                error: Boolean(error("topics")),
              })}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card className="rounded-3xl bg-card/80 shadow-none">
        <CardHeader>
          <CardTitle>Links &amp; abstract</CardTitle>
          <CardDescription>
            External links must use <code>https://</code>. When no Scholar link
            is provided, the public card falls back to a title search.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="doi" label="DOI" optional error={error("doi")}>
              <Input
                id="doi"
                name="doi"
                maxLength={200}
                defaultValue={publication?.doi ?? ""}
                placeholder="10.1016/j.bspc.2023.…"
                className="font-mono text-xs sm:text-sm"
                aria-invalid={Boolean(error("doi")) || undefined}
                aria-describedby={describedByIds("doi", {
                  error: Boolean(error("doi")),
                })}
              />
            </FormField>
            <FormField
              id="url"
              label="Publisher URL"
              optional
              error={error("url")}
            >
              <Input
                id="url"
                name="url"
                type="url"
                inputMode="url"
                defaultValue={publication?.url ?? ""}
                placeholder="https://doi.org/…"
                aria-invalid={Boolean(error("url")) || undefined}
                aria-describedby={describedByIds("url", {
                  error: Boolean(error("url")),
                })}
              />
            </FormField>
          </div>

          <FormField
            id="scholarUrl"
            label="Google Scholar URL"
            optional
            error={error("scholarUrl")}
          >
            <Input
              id="scholarUrl"
              name="scholarUrl"
              type="url"
              inputMode="url"
              defaultValue={publication?.scholarUrl ?? ""}
              placeholder="https://scholar.google.com/scholar?q=…"
              aria-invalid={Boolean(error("scholarUrl")) || undefined}
              aria-describedby={describedByIds("scholarUrl", {
                error: Boolean(error("scholarUrl")),
              })}
            />
          </FormField>

          <FormField
            id="abstract"
            label="Abstract"
            optional
            error={error("abstract")}
            hint="Plain text summary (up to 10,000 characters)."
          >
            <Textarea
              id="abstract"
              name="abstract"
              rows={6}
              maxLength={10_000}
              defaultValue={publication?.abstract ?? ""}
              aria-invalid={Boolean(error("abstract")) || undefined}
              aria-describedby={describedByIds("abstract", {
                hint: true,
                error: Boolean(error("abstract")),
              })}
            />
          </FormField>
        </CardContent>
      </Card>
    </div>
  )
}

export function PublicationForm({
  mode,
  publication,
  action,
}: {
  mode: "create" | "edit"
  publication?: Publication
  action: (
    prev: PublicationFormState,
    formData: FormData
  ) => Promise<PublicationFormState>
}) {
  return (
    <CrudForm<PublicationFormState>
      action={action}
      cancelHref="/admin/publications"
      defaultStatus={publication?.status ?? "DRAFT"}
      defaultTitle={publication?.title ?? ""}
    >
      {publication ? (
        <input type="hidden" name="id" value={publication.id} />
      ) : null}
      <PublicationFields publication={publication} />
      <FormSidebar
        cancelHref="/admin/publications"
        mode={mode}
        entityLabel="publication"
        updatedAt={publication?.updatedAt}
        publishedAt={publication?.publishedAt}
      />
    </CrudForm>
  )
}
