/**
 * Pure, allowlisted `FormData` decoders shared by every admin Server Action.
 * Only keys declared in a module's spec are read, so strict Zod input objects
 * never receive unexpected fields (or prototype-polluting keys).
 */
export type FormFieldKind =
  /** Raw string (`""` preserved so `min(1)` reports "required"). */
  | "string"
  /** Raw string, or `undefined` when blank (for `z.coerce.number()` fields). */
  | "number"
  /** `"true"` / `"on"` / `"1"` → `true`; anything else → `false`. */
  | "boolean"
  /** Newline-delimited list; preserves commas (e.g. `"Shaikh, S. G."`). */
  | "lines"
  /** Comma- or newline-delimited list (e.g. research topics / tags). */
  | "csv"

function asString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : ""
}

/** Splits newline-delimited text into trimmed non-empty entries (deduped). */
export function parseLines(value: FormDataEntryValue | null): string[] {
  const entries = asString(value)
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean)
  return [...new Set(entries)]
}

/** Splits comma- or newline-delimited text into trimmed non-empty entries. */
export function parseCommaList(value: FormDataEntryValue | null): string[] {
  const entries = asString(value)
    .split(/[,\r?\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
  return [...new Set(entries)]
}

export function formBoolean(value: FormDataEntryValue | null): boolean {
  const normalized = asString(value).trim().toLowerCase()
  return normalized === "true" || normalized === "on" || normalized === "1"
}

export function formDataToObject(
  formData: FormData,
  spec: Readonly<Record<string, FormFieldKind>>
): Record<string, unknown> {
  const output: Record<string, unknown> = {}
  for (const [key, kind] of Object.entries(spec)) {
    const raw = formData.get(key)
    switch (kind) {
      case "string":
        output[key] = asString(raw)
        break
      case "number": {
        const text = asString(raw).trim()
        output[key] = text === "" ? undefined : text
        break
      }
      case "boolean":
        output[key] = formBoolean(raw)
        break
      case "lines":
        output[key] = parseLines(raw)
        break
      case "csv":
        output[key] = parseCommaList(raw)
        break
    }
  }
  return output
}
