"use client"

import type { Education } from "@workspace/schemas"
import type { EducationFormState } from "@workspace/actions/education"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  CheckboxCard,
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function EducationForm({
  mode,
  item,
  action,
}: ModuleFormProps<Education, EducationFormState>) {
  return (
    <ContentForm<EducationFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.degree ?? ""}
      titleFieldName="degree"
      cancelHref="/admin/education"
      entityLabel="education entry"
    >
      <FormSection
        title="Degree details"
        description="Academic qualifications shown in the about section and structured data."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="degree"
            label="Degree"
            required
            maxLength={200}
            defaultValue={item?.degree ?? ""}
            placeholder="e.g. Ph.D., M.E., B.E."
          />
          <TextField
            name="field"
            label="Field of study"
            maxLength={240}
            defaultValue={item?.field ?? ""}
            placeholder="e.g. Computer Engineering"
          />
        </div>
        <TextField
          name="institution"
          label="Institution / university"
          required
          maxLength={240}
          defaultValue={item?.institution ?? ""}
          placeholder="e.g. Amity University, Jaipur"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="year"
            label="Year"
            required
            maxLength={40}
            defaultValue={item?.year ?? ""}
            placeholder="e.g. 2024 or 2007"
            hint="Graduation year or period label (up to 40 characters)."
          />
          <TextField
            name="awardedOn"
            label="Awarded detail"
            maxLength={80}
            defaultValue={item?.awardedOn ?? ""}
            placeholder="e.g. March 2024"
            optional
          />
        </div>
        <TextareaField
          name="thesis"
          label="Thesis / dissertation title"
          rows={2}
          maxLength={500}
          defaultValue={item?.thesis ?? ""}
        />
        <CheckboxCard
          name="isDoctorate"
          label="Doctoral degree (Ph.D.)"
          description="Marks this entry as your doctorate so public selectors can feature it first."
          defaultChecked={item?.isDoctorate ?? false}
        />
      </FormSection>
    </ContentForm>
  )
}
