"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { Actor } from "@workspace/schemas"
import { logoutAction } from "@workspace/actions/auth/logout"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { Button } from "@workspace/ui/components/button"
import { useDirection } from "@workspace/ui/components/direction"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet"
import { ExternalLink, LogOut, Menu, Settings2, UserRound } from "lucide-react"

import { ModeToggle } from "@/components/mode-toggle"
import { AdminBreadcrumbs } from "./admin-breadcrumbs"
import { AdminNav } from "./admin-nav"

function monogramFromEmail(email: string): string {
  return email.slice(0, 2).toUpperCase()
}

export function AdminTopbar({ actor }: { actor: Actor }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()
  const direction = useDirection()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="flex h-16 min-w-0 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 rounded-full lg:hidden"
                aria-label="Open admin navigation"
              >
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            }
          />
          <SheetContent
            side={direction === "rtl" ? "right" : "left"}
            className="w-[18rem] gap-0 p-0 sm:max-w-xs"
          >
            <SheetHeader className="border-b p-6 text-start">
              <SheetTitle>Portfolio Admin</SheetTitle>
              <SheetDescription>Manage public site content</SheetDescription>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col pt-4">
              <AdminNav
                id="admin-navigation-mobile"
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>

        <div className="min-w-0 flex-1 overflow-hidden">
          <AdminBreadcrumbs />
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            nativeButton={false}
            render={<Link href="/" />}
            variant="ghost"
            size="sm"
            className="hidden rounded-full md:inline-flex"
          >
            View site
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
          </Button>
          <ModeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  className="h-10 gap-2 rounded-full ps-1.5 pe-2.5"
                >
                  <Avatar size="sm" className="size-7" aria-hidden="true">
                    <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary-strong">
                      {monogramFromEmail(actor.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="sr-only">Account menu: </span>
                  <span className="hidden max-w-40 truncate text-xs font-medium sm:inline">
                    {actor.email}
                  </span>
                  <span className="sr-only sm:hidden">{actor.email}</span>
                </Button>
              }
            />
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-60 bg-popover text-popover-foreground dark:bg-popover"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-popover-foreground">
                    Signed in as administrator
                  </span>
                  <span className="truncate text-xs font-normal text-popover-foreground/70">
                    {actor.email}
                  </span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="md:hidden"
                render={<Link href="/" />}
              >
                <ExternalLink aria-hidden="true" />
                View public site
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/admin/profile" />}>
                <UserRound aria-hidden="true" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/admin/settings" />}>
                <Settings2 aria-hidden="true" />
                SEO & settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <form action={logoutAction}>
                <DropdownMenuItem
                  variant="destructive"
                  nativeButton
                  render={
                    <button type="submit" className="w-full text-start" />
                  }
                >
                  <LogOut aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
