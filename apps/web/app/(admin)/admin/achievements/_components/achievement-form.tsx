"use client"

import type { Achievement } from "@workspace/schemas"
import type { AchievementFormState } from "@workspace/actions/achievements"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  DateField,
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function AchievementForm({
  mode,
  item,
  action,
}: ModuleFormProps<Achievement, AchievementFormState>) {
  return (
    <ContentForm<AchievementFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/achievements"
      entityLabel="achievement"
    >
      <FormSection
        title="Recognition details"
        description="Awards, competitive grants, patents, fellowships, and invited honors."
      >
        <TextField
          name="title"
          label="Title"
          required
          maxLength={240}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. Best Paper Award — ICMLDE 2023"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="issuer"
            label="Issuing organization"
            maxLength={200}
            defaultValue={item?.issuer ?? ""}
            placeholder="e.g. IEEE / Springer / Amity University"
          />
          <DateField
            name="achievedOn"
            label="Date achieved"
            value={item?.achievedOn}
          />
        </div>
        <TextareaField
          name="description"
          label="Description"
          rows={5}
          maxLength={3000}
          defaultValue={item?.description ?? ""}
          hint="Context, selection criteria, or significance (up to 3,000 characters)."
        />
        <TextField
          name="url"
          type="url"
          label="Verification URL"
          defaultValue={item?.url ?? ""}
          placeholder="https://…"
          hint="Optional link to the award listing, patent, or certificate (https:// only)."
        />
      </FormSection>
    </ContentForm>
  )
}
