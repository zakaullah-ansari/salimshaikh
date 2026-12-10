"use client"

import type { Faq } from "@workspace/schemas"
import type { FaqFormState } from "@workspace/actions/faqs"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function FaqForm({
  mode,
  item,
  action,
}: ModuleFormProps<Faq, FaqFormState>) {
  return (
    <ContentForm<FaqFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.question ?? ""}
      titleFieldName="question"
      cancelHref="/admin/faqs"
      entityLabel="FAQ"
    >
      <FormSection
        title="Question & answer"
        description="Common questions from prospective students, research scholars, and collaborators."
      >
        <TextField
          name="question"
          label="Question"
          required
          maxLength={300}
          defaultValue={item?.question ?? ""}
          placeholder="e.g. Do you supervise Ph.D. scholars in machine learning?"
        />
        <TextareaField
          name="answer"
          label="Answer"
          required
          rows={7}
          maxLength={5000}
          defaultValue={item?.answer ?? ""}
          hint="Clear, concise answer shown inside the public FAQ accordion (up to 5,000 characters)."
        />
      </FormSection>
    </ContentForm>
  )
}
