"use client"

import {
  RESEARCH_ICONS,
  RESEARCH_VISUALS,
  type Specialization,
} from "@workspace/schemas"
import type { SpecializationFormState } from "@workspace/actions/specializations"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  BoundSlugField,
  CheckboxCard,
  EnumSelectField,
  FormSection,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export const ICON_LABELS: Record<(typeof RESEARCH_ICONS)[number], string> = {
  brain: "Brain — Machine learning",
  "heart-pulse": "Heart pulse — Healthcare / recommenders",
  "shield-check": "Shield check — Disease prediction / security",
  radio: "Radio — Wireless & sensor networks",
  "cloud-rain": "Cloud rain — Environmental forecasting",
  watch: "Watch — Wearables & IoT",
}

export const VISUAL_LABELS: Record<(typeof RESEARCH_VISUALS)[number], string> =
  {
    pipeline: "Pipeline — Data → ensemble ML → prediction",
    flow: "Flow — Decision-support flow",
    ensemble: "Ensemble — Combined classifiers",
    network: "Network — Connected nodes",
    forecast: "Forecast — Time-series trend",
    wearable: "Wearable — Sensor vitals",
  }

export function SpecializationForm({
  mode,
  item,
  action,
}: ModuleFormProps<Specialization, SpecializationFormState>) {
  return (
    <ContentForm<SpecializationFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/specializations"
      entityLabel="specialization"
    >
      <FormSection
        title="Research area"
        description="Shown in the asymmetric research bento grid on the public portfolio."
      >
        <TextField
          name="eyebrow"
          label="Eyebrow"
          maxLength={120}
          defaultValue={item?.eyebrow ?? ""}
          placeholder="e.g. Flagship Research"
          hint='Short uppercase kicker above the title (e.g. "Flagship Research", "Decision Support").'
        />
        <TextareaField
          name="title"
          label="Title"
          required
          rows={2}
          maxLength={200}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. Vector-Borne Disease & Dengue Prediction"
        />
        <BoundSlugField defaultValue={item?.slug ?? ""} />
        <TextareaField
          name="description"
          label="Description"
          rows={4}
          maxLength={2000}
          defaultValue={item?.description ?? ""}
          hint="Concise summary of the problem space, methods, and impact (up to 2,000 characters)."
        />
        <TextField
          name="tags"
          label="Topic tags"
          defaultValue={item?.tags.join(", ") ?? ""}
          placeholder="Dengue Fever, Classification, Recommendation"
          hint="Comma-separated (up to 12 tags)."
        />
      </FormSection>

      <FormSection
        title="Card presentation"
        description="Controls the icon, mini-diagram, and grid span inside the research bento."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <EnumSelectField
            name="icon"
            label="Icon"
            items={ICON_LABELS}
            defaultValue={item?.icon ?? "brain"}
          />
          <EnumSelectField
            name="visual"
            label="Diagram"
            items={VISUAL_LABELS}
            defaultValue={item?.visual ?? "pipeline"}
          />
        </div>
        <CheckboxCard
          name="wide"
          label="Wide bento card"
          description="Spans two columns on medium and large screens. Use at most two wide cards per row cycle to keep the grid balanced."
          defaultChecked={item?.wide ?? false}
        />
        <CheckboxCard
          name="flagship"
          label="Flagship research highlight"
          description="Applies the primary flagship accent treatment for your lead doctoral / core research area."
          defaultChecked={item?.flagship ?? false}
        />
      </FormSection>
    </ContentForm>
  )
}
