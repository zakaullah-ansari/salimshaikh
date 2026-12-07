"use client"

import { TEACHING_LEVELS, type Teaching } from "@workspace/schemas"
import type { TeachingFormState } from "@workspace/actions/teaching"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  EnumSelectField,
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export const LEVEL_LABELS: Record<(typeof TEACHING_LEVELS)[number], string> = {
  UG: "Undergraduate (UG)",
  PG: "Postgraduate (PG)",
}

export function TeachingForm({
  mode,
  item,
  action,
}: ModuleFormProps<Teaching, TeachingFormState>) {
  return (
    <ContentForm<TeachingFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/teaching"
      entityLabel="course"
    >
      <FormSection
        title="Course details"
        description="Undergraduate and postgraduate courses shown in the teaching section."
      >
        <TextField
          name="title"
          label="Course title"
          required
          maxLength={240}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. Machine Learning"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <EnumSelectField
            name="level"
            label="Level"
            items={LEVEL_LABELS}
            defaultValue={item?.level ?? "UG"}
          />
          <TextField
            name="category"
            label="Category / track"
            maxLength={120}
            defaultValue={item?.category ?? ""}
            placeholder="e.g. Artificial Intelligence, Core CS"
          />
        </div>
        <TextField
          name="institution"
          label="Institution"
          maxLength={240}
          defaultValue={item?.institution ?? ""}
          hint="Optional override if taught at another institution or workshop."
        />
        <TextareaField
          name="description"
          label="Description"
          rows={5}
          maxLength={3000}
          defaultValue={item?.description ?? ""}
          hint="Syllabus focus, lab work, and learning outcomes (up to 3,000 characters)."
        />
      </FormSection>
    </ContentForm>
  )
}
