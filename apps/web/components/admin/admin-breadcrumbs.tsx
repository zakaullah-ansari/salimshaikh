"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb"

import { findNavItemByPath } from "@/lib/admin/nav-config"

function humanizeSegment(segment: string): string {
  if (segment === "new") return "New"
  if (segment === "edit") return "Edit"
  if (/^[0-9a-f-]{36}$/i.test(segment)) return "Details"
  return segment
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export function AdminBreadcrumbs() {
  const pathname = usePathname()
  const current = findNavItemByPath(pathname)

  if (!current || current.href === "/admin") {
    return (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>Overview</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }

  const remainder = pathname
    .slice(current.href.length)
    .split("/")
    .filter(Boolean)

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="hidden sm:inline-flex">
          <BreadcrumbLink render={<Link href="/admin" />}>Admin</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="hidden sm:block" />
        <BreadcrumbItem>
          {remainder.length === 0 ? (
            <BreadcrumbPage className="truncate">
              {current.label}
            </BreadcrumbPage>
          ) : (
            <BreadcrumbLink render={<Link href={current.href} />}>
              {current.label}
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {remainder.map((segment, index) => {
          const isLast = index === remainder.length - 1
          const label = humanizeSegment(segment)
          return (
            <React.Fragment key={`${segment}-${index}`}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage className="truncate">{label}</BreadcrumbPage>
                ) : (
                  <span>{label}</span>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
