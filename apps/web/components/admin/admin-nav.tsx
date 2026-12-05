"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@workspace/ui/lib/utils"

import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  isNavItemActive,
} from "@/lib/admin/nav-config"

export function AdminNav({
  onNavigate,
  id = "admin-navigation",
}: {
  onNavigate?: () => void
  id?: string
}) {
  const pathname = usePathname()

  return (
    <nav
      id={id}
      aria-label="Admin sections"
      className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 pb-6"
    >
      {ADMIN_NAV_GROUPS.map((group) => {
        const items = ADMIN_NAV_ITEMS.filter((item) => item.group === group)
        return (
          <div key={group} className="flex flex-col gap-1.5">
            <p className="px-3 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {group}
            </p>
            <ul className="flex flex-col gap-1">
              {items.map((item) => {
                const active = isNavItemActive(pathname, item.href)
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-w-0 items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        active
                          ? "bg-primary-soft text-primary-strong"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">
                        {item.label}
                      </span>
                      {!item.implemented ? (
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Step {item.step}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
