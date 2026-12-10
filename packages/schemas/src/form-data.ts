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

function decodeScalar(kind: FormFieldKind, raw: FormDataEntryValue | null) {
  switch (kind) {
    case "string":
      return asString(raw)
    case "number": {
      const text = asString(raw).trim()
      return text === "" ? undefined : text
    }
    case "boolean":
      return formBoolean(raw)
    case "lines":
      return parseLines(raw)
    case "csv":
      return parseCommaList(raw)
  }
}

/**
 * Allowlisted decoder for repeatable object rows submitted as
 * `<prefix>.<index>.<field>` (e.g. `socials.0.href`).
 *
 * - Only declared `spec` subfields are read (unknown / `__proto__` keys ignored).
 * - Indices are contiguous `0..maxItems - 1`: iteration stops at the first gap
 *   and never probes beyond `maxItems`, so hostile indices (`999999`) are inert.
 * - An item exists at `index` when at least one declared subfield is present.
 */
export function decodeFieldArray(
  formData: FormData,
  prefix: string,
  spec: Readonly<Record<string, FormFieldKind>>,
  maxItems: number
): Record<string, unknown>[] {
  const fields = Object.entries(spec)
  const items: Record<string, unknown>[] = []
  const limit = Math.max(0, Math.floor(maxItems))

  for (let index = 0; index < limit; index += 1) {
    const present = fields.some(
      ([field]) => formData.get(`${prefix}.${index}.${field}`) !== null
    )
    if (!present) break

    const item: Record<string, unknown> = {}
    for (const [field, kind] of fields) {
      item[field] = decodeScalar(
        kind,
        formData.get(`${prefix}.${index}.${field}`)
      )
    }
    items.push(item)
  }

  return items
}
