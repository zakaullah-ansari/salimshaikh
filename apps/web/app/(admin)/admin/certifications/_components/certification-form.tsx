"use client"

import type { Certification } from "@workspace/schemas"
import type { CertificationFormState } from "@workspace/actions/certifications"

import {
  ContentForm,
  type ModuleFormProps,
} from "@/components/admin/crud/content-form"
import {
  DateField,
  FormSection,
  OptionalMediaInput,
  TextField,
  TextareaField,
} from "@/components/admin/crud/fields"

export function CertificationForm({
  mode,
  item,
  action,
}: ModuleFormProps<Certification, CertificationFormState>) {
  return (
    <ContentForm<CertificationFormState>
      action={action}
      mode={mode}
      item={item}
      defaultTitle={item?.title ?? ""}
      cancelHref="/admin/certifications"
      entityLabel="certification"
    >
      <FormSection
        title="Certification details"
        description="Professional certifications, faculty development programs, and credentials."
      >
        <TextField
          name="title"
          label="Certification title"
          required
          maxLength={240}
          defaultValue={item?.title ?? ""}
          placeholder="e.g. NPTEL — Machine Learning for Engineering"
        />
        <TextField
          name="issuer"
          label="Issuing organization"
          required
          maxLength={200}
          defaultValue={item?.issuer ?? ""}
          placeholder="e.g. NPTEL / IIT Kharagpur, Coursera, AWS"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField
            name="issuedOn"
            label="Issue date"
            value={item?.issuedOn}
          />
          <DateField
            name="expiresOn"
            label="Expiry date"
            value={item?.expiresOn}
            hint="Leave blank if the credential does not expire."
          />
        </div>
        <TextareaField
          name="description"
          label="Description"
          rows={4}
          maxLength={2000}
          defaultValue={item?.description ?? ""}
          hint="Topics covered, grade/score, or relevance (up to 2,000 characters)."
        />
      </FormSection>

      <FormSection
        title="Credential verification"
        description="Optional public verification details. Certificate file upload arrives with the media library in Step 8."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="credentialId"
            label="Credential ID"
            maxLength={200}
            defaultValue={item?.credentialId ?? ""}
            placeholder="e.g. NPTEL24CS01S1234567"
          />
          <TextField
            name="credentialUrl"
            type="url"
            label="Verification URL"
            defaultValue={item?.credentialUrl ?? ""}
            placeholder="https://…"
            hint="Public https:// link to verify this credential."
          />
        </div>
        <OptionalMediaInput name="mediaId" value={item?.mediaId} />
      </FormSection>
    </ContentForm>
  )
}
