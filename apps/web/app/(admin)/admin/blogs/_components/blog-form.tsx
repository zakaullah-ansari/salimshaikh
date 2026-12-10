"use client"

import { useState } from "react"
import { readingTimeFromContent, type Blog } from "@workspace/schemas"
import type { BlogFormState } from "@workspace/actions/blogs"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  BoundSlugField,
  DateField,
  FormSection,
  OptionalMediaInput,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function BlogForm({
  mode,
  item,
  action,
}: ModuleFormProps<Blog, BlogFormState>) {
  const [readingTime, setReadingTime] = useState(() =>
    readingTimeFromContent(item?.content ?? "")
  )

  return (
    <ContentForm<BlogFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/blogs"
      entityLabel="blog post"
      publishedAt={item?.publishedAt}
    >
      <FormSection
        title="Post details"
        description="Reading time is recalculated on the server at 200 words per minute (minimum 1 minute) every time you save."
      >
        <TextField
          name="title"
          label="Title"
          required
          maxLength={240}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. Notes from supervising undergraduate ML capstones"
        />
        <BoundSlugField defaultValue={item?.slug ?? ""} />
        <TextareaField
          name="excerpt"
          label="Excerpt"
          rows={3}
          maxLength={600}
          defaultValue={item?.excerpt ?? ""}
          hint="Short teaser shown on blog cards (up to 600 characters)."
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="tags"
            label="Tags"
            defaultValue={item?.tags.join(", ") ?? ""}
            placeholder="Teaching, Machine Learning"
            hint="Comma-separated (up to 20 tags)."
          />
          <DateField
            name="publishedAt"
            label="Publish date"
            value={item?.publishedAt}
            hint="Leave blank to stamp the moment it is first published."
          />
        </div>
        <OptionalMediaInput name="coverMediaId" value={item?.coverMediaId} />
      </FormSection>

      <FormSection
        title="Post body"
        description="Markdown or plain text (fenced code blocks are excluded from reading time)."
      >
        <TextareaField
          name="content"
          label="Content"
          rows={16}
          maxLength={200_000}
          defaultValue={item?.content ?? ""}
          onInput={(event) =>
            setReadingTime(readingTimeFromContent(event.currentTarget.value))
          }
          hint={`Estimated reading time: ${readingTime} min (final value is computed on save).`}
          className="[&_textarea]:font-mono [&_textarea]:text-sm"
        />
      </FormSection>
    </ContentForm>
  )
}
