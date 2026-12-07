"use client"

import Link from "next/link"
import type { ProfileFormState } from "@workspace/actions/profile"
import type { Profile, ProfileInput } from "@workspace/schemas"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import {
  FormSection,
  TextareaField,
  TextField,
} from "@/components/admin/crud/fields"
import { MediaReferenceField } from "@/components/admin/crud/media-reference-field"
import { SingletonForm } from "@/components/admin/crud/singleton-form"
import {
  AffiliationStripArray,
  AlmaMatersArray,
  ProcessStandardsArray,
  ResearchWorkflowArray,
  SocialLinksArray,
} from "./profile-repeaters"

export function ProfileForm({
  item,
  values,
  action,
}: {
  item: Profile | null
  values: ProfileInput
  action: (
    prev: ProfileFormState,
    formData: FormData
  ) => Promise<ProfileFormState>
}) {
  return (
    <SingletonForm<ProfileFormState>
      action={action}
      basePath="/admin/profile"
      entityLabel="profile"
      status={values.status}
      expectedUpdatedAt={item?.updatedAt.toISOString() ?? ""}
      updatedAt={item?.updatedAt}
      allowArchivedNotice
      sidebarExtra={
        <Card size="sm" className="rounded-3xl bg-card/60 shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Where this appears</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
            <p>
              Drives the public hero, about, methodology, affiliation strip, and
              contact sections once public data binding ships in Step 11.
            </p>
            <p>
              Degree history and appointments are managed separately in{" "}
              <Link
                href="/admin/education"
                className="font-medium text-primary-strong underline-offset-4 hover:underline"
              >
                Education
              </Link>{" "}
              and{" "}
              <Link
                href="/admin/experience"
                className="font-medium text-primary-strong underline-offset-4 hover:underline"
              >
                Experience
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      }
    >
      <FormSection
        title="Identity & affiliation"
        description="Primary name, role, department, and institution used across metadata and headings."
      >
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <TextField
            name="name"
            label="Full name"
            required
            maxLength={120}
            defaultValue={values.name}
            autoComplete="name"
          />
          <TextField
            name="title"
            label="Title / role"
            required
            maxLength={160}
            defaultValue={values.title}
          />
          <TextField
            name="department"
            label="Department (full)"
            maxLength={240}
            defaultValue={values.department}
            className="sm:col-span-2"
          />
          <TextField
            name="departmentShort"
            label="Department (short)"
            maxLength={60}
            defaultValue={values.departmentShort}
            placeholder="CSE (AIML)"
          />
          <TextField
            name="location"
            label="Location"
            maxLength={160}
            defaultValue={values.location}
          />
          <TextField
            name="institution"
            label="Institution (full)"
            maxLength={240}
            defaultValue={values.institution}
            className="sm:col-span-2"
          />
          <TextField
            name="institutionShort"
            label="Institution (short)"
            maxLength={60}
            defaultValue={values.institutionShort}
            placeholder="AIKTC"
          />
          <TextField
            name="affiliation"
            label="Formal affiliation line"
            maxLength={240}
            defaultValue={values.affiliation}
          />
        </div>
      </FormSection>

      <FormSection
        title="Hero & summary"
        description="Two-line headline, status pill, research tagline, and short hero summary."
      >
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <TextField
            name="statusLabel"
            label="Status pill label"
            maxLength={160}
            defaultValue={values.statusLabel}
            className="sm:col-span-2"
          />
          <TextField
            name="heroLine1"
            label="Hero headline · line 1"
            maxLength={160}
            defaultValue={values.heroLine1}
          />
          <TextField
            name="heroLine2"
            label="Hero headline · line 2 (accent)"
            maxLength={160}
            defaultValue={values.heroLine2}
          />
        </div>
        <TextField
          name="tagline"
          label="Research tagline"
          maxLength={240}
          defaultValue={values.tagline}
        />
        <TextareaField
          name="heroSummary"
          label="Hero summary"
          rows={3}
          maxLength={1000}
          defaultValue={values.heroSummary}
        />
        <TextareaField
          name="introduction"
          label="Short introduction"
          hint="Used in search / Person descriptions."
          rows={3}
          maxLength={1000}
          defaultValue={values.introduction}
        />
      </FormSection>

      <FormSection
        title="Biography & collaboration"
        description="Separate biography paragraphs with a blank line. Only include verified facts — no invented citation counts or metrics."
      >
        <TextareaField
          name="bio"
          label="Biography paragraphs"
          optional
          hint="Blank line between paragraphs."
          rows={9}
          maxLength={50_000}
          defaultValue={values.bio}
        />
        <TextareaField
          name="collaborationNote"
          label="Collaboration note"
          rows={3}
          maxLength={1500}
          defaultValue={values.collaborationNote}
        />
        <TextField
          name="email"
          type="email"
          label="Public contact email"
          hint="Leave blank if no public email is verified; never guess an address."
          maxLength={254}
          defaultValue={values.email}
          autoComplete="email"
        />
      </FormSection>

      <FormSection
        title="Portrait & resume"
        description="References to Media Library records. Image slots require an image; the resume slot requires a PDF."
      >
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <MediaReferenceField
            name="avatarMediaId"
            label="Portrait image"
            kindLabel="JPG, PNG, WebP, or AVIF image"
            defaultValue={values.avatarMediaId}
          />
          <MediaReferenceField
            name="resumeMediaId"
            label="Resume / CV"
            kindLabel="PDF"
            defaultValue={values.resumeMediaId}
          />
        </div>
      </FormSection>

      <FormSection title="Links & trust signals">
        <SocialLinksArray initialItems={values.socials} />
        <AlmaMatersArray initialItems={values.almaMaters} />
        <AffiliationStripArray initialItems={values.affiliationStrip} />
      </FormSection>

      <FormSection title="Methodology">
        <ResearchWorkflowArray initialItems={values.researchWorkflow} />
        <ProcessStandardsArray initialItems={values.processStandards} />
      </FormSection>
    </SingletonForm>
  )
}
