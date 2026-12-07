"use client"

import type { Article } from "@workspace/schemas"
import type { ArticleFormState } from "@workspace/actions/articles"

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

export function ArticleForm({
  mode,
  item,
  action,
}: ModuleFormProps<Article, ArticleFormState>) {
  return (
    <ContentForm<ArticleFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/articles"
      entityLabel="article"
      publishedAt={item?.publishedAt}
    >
      <FormSection
        title="Article details"
        description="Long-form scholarly essays and technical write-ups, distinct from informal blog posts."
      >
        <TextField
          name="title"
          label="Title"
          required
          maxLength={240}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. Reproducible Ensemble Pipelines for Clinical Decision Support"
        />
        <BoundSlugField defaultValue={item?.slug ?? ""} />
        <TextareaField
          name="summary"
          label="Summary"
          rows={3}
          maxLength={1000}
          defaultValue={item?.summary ?? ""}
          hint="Short abstract used in article cards and link previews (up to 1,000 characters)."
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="url"
            type="url"
            label="External URL"
            defaultValue={item?.url ?? ""}
            placeholder="https://doi.org/…"
            hint="Optional publisher or repository link (https:// only)."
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
        title="Body & topics"
        description="Markdown or plain text. Cover image selection arrives with the media library in Step 8."
      >
        <TextareaField
          name="content"
          label="Content"
          rows={16}
          maxLength={200_000}
          defaultValue={item?.content ?? ""}
          placeholder={"## Introduction\n\nWrite the article body here…"}
          className="[&_textarea]:font-mono [&_textarea]:text-sm"
        />
        <TextField
          name="tags"
          label="Tags"
          defaultValue={item?.tags.join(", ") ?? ""}
          placeholder="Machine Learning, Reproducibility"
          hint="Comma-separated (up to 20 tags)."
        />
      </FormSection>
    </ContentForm>
  )
}
