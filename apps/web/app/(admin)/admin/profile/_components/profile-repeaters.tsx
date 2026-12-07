"use client"

import type {
  AffiliationKind,
  AffiliationMarkItem,
  AlmaMaterItem,
  ProcessStandardItem,
  SocialLinkItem,
  SocialPlatform,
  WorkflowStepItem,
} from "@workspace/schemas"
import { PROFILE_ARRAY_LIMITS } from "@workspace/schemas"

import {
  ArrayEnumField,
  ArrayTextField,
  FieldArray,
} from "@/components/admin/crud/field-array"

const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  scholar: "Google Scholar",
  linkedin: "LinkedIn",
  email: "Email",
  website: "Website",
}

const AFFILIATION_LABELS: Record<AffiliationKind, string> = {
  Institution: "Institution",
  "Alma Mater": "Alma Mater",
  Publisher: "Publisher",
  Journal: "Journal",
}

export function SocialLinksArray({
  initialItems,
}: {
  initialItems: readonly SocialLinkItem[]
}) {
  return (
    <FieldArray<SocialLinkItem>
      name="socials"
      label="Social & profile links"
      itemLabel="link"
      description="HTTPS links or mailto: addresses shown in the hero, contact section, and footer. Scoped lookups are fine until canonical profile URLs exist."
      initialItems={initialItems}
      maxItems={PROFILE_ARRAY_LIMITS.socials}
      createItem={() => ({
        platform: "website",
        label: "",
        href: "https://",
        description: "",
      })}
      getItemTitle={(item, index) =>
        item.label.trim() ||
        `${SOCIAL_LABELS[item.platform] ?? "Link"} ${index + 1}`
      }
      renderFields={(ctx) => (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <ArrayEnumField<SocialLinkItem, SocialPlatform>
            ctx={ctx}
            field="platform"
            label="Platform"
            items={SOCIAL_LABELS}
          />
          <ArrayTextField
            ctx={ctx}
            field="label"
            label="Label"
            required
            maxLength={80}
            placeholder="Google Scholar"
          />
          <ArrayTextField
            ctx={ctx}
            field="href"
            label="URL or mailto"
            required
            type="text"
            maxLength={500}
            placeholder="https://… or mailto:name@university.edu"
            className="sm:col-span-2"
          />
          <ArrayTextField
            ctx={ctx}
            field="description"
            label="Description"
            maxLength={200}
            placeholder="Publications, citations & research record"
            className="sm:col-span-2"
          />
        </div>
      )}
    />
  )
}

export function AlmaMatersArray({
  initialItems,
}: {
  initialItems: readonly AlmaMaterItem[]
}) {
  return (
    <FieldArray<AlmaMaterItem>
      name="almaMaters"
      label="Alma mater seals"
      itemLabel="seal"
      description="Overlapping degree badges in the hero trust stack. Full degree history lives in Education."
      initialItems={initialItems}
      maxItems={PROFILE_ARRAY_LIMITS.almaMaters}
      createItem={() => ({ initials: "", institution: "", credential: "" })}
      getItemTitle={(item, index) =>
        item.institution.trim() || item.initials.trim() || `Seal ${index + 1}`
      }
      renderFields={(ctx) => (
        <div className="grid min-w-0 gap-3 sm:grid-cols-12">
          <ArrayTextField
            ctx={ctx}
            field="initials"
            label="Initials"
            required
            maxLength={6}
            placeholder="AU"
            className="sm:col-span-3"
          />
          <ArrayTextField
            ctx={ctx}
            field="institution"
            label="Institution"
            required
            maxLength={200}
            placeholder="Amity University, Jaipur"
            className="sm:col-span-9"
          />
          <ArrayTextField
            ctx={ctx}
            field="credential"
            label="Credential"
            required
            maxLength={200}
            placeholder="Ph.D. CSE · 2024"
            className="sm:col-span-12"
          />
        </div>
      )}
    />
  )
}

export function AffiliationStripArray({
  initialItems,
}: {
  initialItems: readonly AffiliationMarkItem[]
}) {
  return (
    <FieldArray<AffiliationMarkItem>
      name="affiliationStrip"
      label="Affiliation strip"
      itemLabel="mark"
      description="Factual institutions, alma maters, publishers, and journals shown below the hero (never vanity 'featured in' claims)."
      initialItems={initialItems}
      maxItems={PROFILE_ARRAY_LIMITS.affiliationStrip}
      createItem={() => ({ name: "", kind: "Institution" })}
      getItemTitle={(item, index) => item.name.trim() || `Mark ${index + 1}`}
      renderFields={(ctx) => (
        <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <ArrayTextField
            ctx={ctx}
            field="name"
            label="Name"
            required
            maxLength={120}
            placeholder="Elsevier"
          />
          <ArrayEnumField<AffiliationMarkItem, AffiliationKind>
            ctx={ctx}
            field="kind"
            label="Kind"
            items={AFFILIATION_LABELS}
          />
        </div>
      )}
    />
  )
}

export function ResearchWorkflowArray({
  initialItems,
}: {
  initialItems: readonly WorkflowStepItem[]
}) {
  return (
    <FieldArray<WorkflowStepItem>
      name="researchWorkflow"
      label="Research workflow steps"
      itemLabel="step"
      description="Numbered methodology roadmap grounded in verified thesis and publication evidence."
      initialItems={initialItems}
      maxItems={PROFILE_ARRAY_LIMITS.researchWorkflow}
      createItem={(index) => ({
        step: String(index + 1).padStart(2, "0"),
        title: "",
        description: "",
        evidence: "",
      })}
      getItemTitle={(item, index) =>
        item.title.trim() || `Step ${item.step.trim() || index + 1}`
      }
      renderFields={(ctx) => (
        <div className="grid min-w-0 gap-3 sm:grid-cols-12">
          <ArrayTextField
            ctx={ctx}
            field="step"
            label="Step"
            required
            maxLength={8}
            placeholder="01"
            className="sm:col-span-2"
          />
          <ArrayTextField
            ctx={ctx}
            field="title"
            label="Title"
            required
            maxLength={160}
            placeholder="Systematic Literature & Model Review"
            className="sm:col-span-10"
          />
          <ArrayTextField
            ctx={ctx}
            field="description"
            label="Description"
            required
            multiline
            rows={2}
            spellCheck
            maxLength={1000}
            className="sm:col-span-12"
          />
          <ArrayTextField
            ctx={ctx}
            field="evidence"
            label="Evidence"
            required
            maxLength={240}
            placeholder="Elsevier BSPC · 2023"
            className="sm:col-span-12"
          />
        </div>
      )}
    />
  )
}

export function ProcessStandardsArray({
  initialItems,
}: {
  initialItems: readonly ProcessStandardItem[]
}) {
  return (
    <FieldArray<ProcessStandardItem>
      name="processStandards"
      label="Process standards"
      itemLabel="standard"
      description="Checklist panel beside the research workflow."
      initialItems={initialItems}
      maxItems={PROFILE_ARRAY_LIMITS.processStandards}
      createItem={() => ({ title: "", description: "" })}
      getItemTitle={(item, index) =>
        item.title.trim() || `Standard ${index + 1}`
      }
      renderFields={(ctx) => (
        <div className="grid min-w-0 gap-3">
          <ArrayTextField
            ctx={ctx}
            field="title"
            label="Title"
            required
            maxLength={160}
            placeholder="Peer-Reviewed Publication Venues"
          />
          <ArrayTextField
            ctx={ctx}
            field="description"
            label="Description"
            required
            multiline
            rows={2}
            spellCheck
            maxLength={1000}
          />
        </div>
      )}
    />
  )
}
