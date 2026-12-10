"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"

/**
 * Form-participating Base UI select for the GET filter bar. Keyed by
 * `name:value` from the RSC toolbar so each navigation syncs to the canonical
 * fail-soft URL state.
 */
export function AuditFilterSelect({
  id,
  name,
  label,
  value,
  items,
  className,
}: {
  id: string
  name: string
  label: string
  value: string
  items: Record<string, string>
  className?: string
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id} className="mb-1.5 text-xs">
        {label}
      </Label>
      <Select<string> name={name} items={items} defaultValue={value}>
        <SelectTrigger id={id} className="h-9 w-full cursor-pointer">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([itemValue, itemLabel]) => (
            <SelectItem key={itemValue} value={itemValue}>
              {itemLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
