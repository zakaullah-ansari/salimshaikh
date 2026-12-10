"use client"

import { useState } from "react"
import type { Experience } from "@workspace/schemas"
import type { ExperienceFormState } from "@workspace/actions/experience"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  CheckboxCard,
  DateField,
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function ExperienceForm({
  mode,
  item,
  action,
}: ModuleFormProps<Experience, ExperienceFormState>) {
  const [isCurrent, setIsCurrent] = useState(item?.isCurrent ?? false)

  return (
    <ContentForm<ExperienceFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.role ?? ""}
      titleFieldName="role"
      cancelHref="/admin/experience"
      entityLabel="experience entry"
    >
      <FormSection
        title="Role & organization"
        description="Academic, research, and industry appointments."
      >
        <TextField
          name="role"
          label="Role / designation"
          required
          maxLength={200}
          defaultValue={item?.role ?? ""}
          placeholder="e.g. Associate Professor & Head"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="organization"
            label="Organization"
            required
            maxLength={240}
            defaultValue={item?.organization ?? ""}
            placeholder="e.g. Anjuman-I-Islam's Kalsekar Technical Campus"
          />
          <TextField
            name="department"
            label="Department"
            maxLength={200}
            defaultValue={item?.department ?? ""}
            placeholder="e.g. Computer Engineering"
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="location"
            label="Location"
            maxLength={160}
            defaultValue={item?.location ?? ""}
            placeholder="e.g. New Panvel, Maharashtra"
          />
          <TextField
            name="employmentType"
            label="Employment type"
            maxLength={80}
            defaultValue={item?.employmentType ?? ""}
            placeholder="e.g. Full-time, Visiting, Adjunct"
          />
        </div>
      </FormSection>

      <FormSection title="Tenure & highlights">
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField
            name="startDate"
            label="Start date"
            required
            value={item?.startDate}
          />
          <DateField
            name="endDate"
            label="End date"
            value={item?.endDate}
            disabled={isCurrent}
            hint={
              isCurrent
                ? "Disabled while this is your current role."
                : "Leave blank only if this is your current role."
            }
          />
        </div>
        <CheckboxCard
          name="isCurrent"
          label="Current role"
          description="Marks this appointment as ongoing (end date is ignored)."
          defaultChecked={item?.isCurrent ?? false}
          onCheckedChange={setIsCurrent}
        />
        <TextareaField
          name="description"
          label="Description"
          rows={4}
          maxLength={5000}
          defaultValue={item?.description ?? ""}
        />
        <TextareaField
          name="highlights"
          label="Key highlights"
          rows={5}
          defaultValue={item?.highlights.join("\n") ?? ""}
          placeholder={
            "Led NBA/NAAC accreditation preparation\nIntroduced project-based ML labs"
          }
          hint="One highlight per line (up to 15)."
        />
      </FormSection>
    </ContentForm>
  )
}
