"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"
import { GraduationCapIcon, MenuIcon } from "lucide-react"

import { LinkedInIcon } from "@/components/brand-icons"
import { ModeToggle } from "@/components/mode-toggle"
import {
  linkedInLink as defaultLinkedInLink,
  navigation as defaultNavigation,
  scholarLink as defaultScholarLink,
  type NavItem,
  type SocialLink,
} from "@/data/profile"
import {
  BASELINE_PROFILE_VIEW,
  type PublicProfileView,
} from "@/lib/public/view-model"

interface NavbarProps {
  profile?: PublicProfileView
  navigation?: readonly NavItem[]
  scholarLink?: SocialLink
  linkedInLink?: SocialLink | null
}

/** Scroll-spy ids work for both `#about` and `/#about` hrefs. */
function sectionIdFor(href: string): string | null {
  const hash = href.indexOf("#")
  if (hash < 0 || hash === href.length - 1) return null
  return href.slice(hash + 1)
}

/**
 * Sticky Maia navigation: a floating rounded-full pill bar with ghost pill
 * links, scroll-spy highlighting, and a soft rounded drawer on mobile.
 * Uses logical spacing (ms-/me-/ps-/pe-) throughout for RTL safety.
 */
export function Navbar({
  profile = BASELINE_PROFILE_VIEW,
  navigation = defaultNavigation,
  scholarLink = defaultScholarLink,
  linkedInLink = defaultLinkedInLink,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [activeSection, setActiveSection] = React.useState<string | null>(null)

  React.useEffect(() => {
    const sections = navigation
      .map((item) => {
        const id = sectionIdFor(item.href)
        return id ? document.getElementById(id) : null
      })
      .filter((el): el is HTMLElement => el !== null)

    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id)
          }
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    )

    sections.forEach((section) => observer.observe(section))

    function onScroll() {
      if (window.scrollY < 240) {
        setActiveSection(null)
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()

    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", onScroll)
    }
  }, [navigation])

  return (
    <header className="sticky top-0 z-40 w-full px-4 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 rounded-full bg-card/90 ps-3 pe-2.5 shadow-sm ring-1 ring-foreground/10 backdrop-blur-md supports-backdrop-filter:bg-card/80">
        <Link
          href="/#top"
          className="group flex min-w-0 items-center gap-3 rounded-full py-1 pe-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="sr-only">Back to top: </span>
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold tracking-tight text-primary-foreground shadow-sm transition-transform duration-200 group-hover:scale-105"
          >
            {profile.monogram}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate font-heading text-sm font-semibold text-foreground">
              {profile.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {profile.roleShort} · {profile.departmentShort} ·{" "}
              {profile.institutionShort}
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {navigation.map((item) => {
            const isActive =
              activeSection !== null &&
              activeSection === sectionIdFor(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "rounded-full px-3 py-2 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring xl:px-3.5 xl:text-sm",
                  isActive
                    ? "bg-primary-soft text-primary-strong"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <ModeToggle />

          <Button
            variant="outline"
            size="sm"
            render={
              <a
                href={scholarLink.href}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            className="hidden rounded-full px-3.5 md:inline-flex lg:max-xl:hidden"
            nativeButton={false}
          >
            <GraduationCapIcon data-icon="inline-start" />
            Scholar
          </Button>

          <Button
            size="sm"
            render={<Link href="/#contact" />}
            className="hidden rounded-full px-3.5 sm:inline-flex"
            nativeButton={false}
          >
            Connect
          </Button>

          <Sheet open={mobileOpen} onOpenChange={(open) => setMobileOpen(open)}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <MenuIcon />
                </Button>
              }
            />
            <SheetContent
              side="right"
              className="w-[88%] gap-0 rounded-s-3xl border-s p-0 sm:max-w-sm"
            >
              <SheetHeader className="gap-2 p-6 pe-14 pt-5 pb-4 text-start">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
                  >
                    {profile.monogram}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <SheetTitle className="text-base font-semibold">
                      {profile.name}
                    </SheetTitle>
                    <SheetDescription className="break-words">
                      {profile.roleShort} · {profile.departmentShort}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1.5 px-4 py-2"
              >
                {navigation.map((item) => {
                  const isActive =
                    activeSection !== null &&
                    activeSection === sectionIdFor(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive ? "location" : undefined}
                      className={cn(
                        "rounded-2xl px-4 py-3 text-base font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "bg-primary-soft text-primary-strong"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </nav>

              <div className="mt-auto flex flex-col gap-4 border-t p-6">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {profile.institution}, {profile.location}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="outline"
                    render={
                      <a
                        href={scholarLink.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                    className="flex-1 rounded-full"
                    nativeButton={false}
                  >
                    <GraduationCapIcon data-icon="inline-start" />
                    Google Scholar
                  </Button>
                  {linkedInLink && (
                    <Button
                      variant="outline"
                      size="icon"
                      render={
                        <a
                          href={linkedInLink.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={linkedInLink.label || "LinkedIn"}
                        />
                      }
                      className="rounded-full"
                      nativeButton={false}
                    >
                      <LinkedInIcon />
                    </Button>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
