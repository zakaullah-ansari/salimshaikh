"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

const themes = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

/**
 * Pill-shaped Maia theme switcher showcasing the preset's
 * inverted-translucent rounded-2xl dropdown menu.
 */
export function ModeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const currentTheme = mounted ? (theme ?? "system") : "system"
  const pathname = usePathname()
  const hotkeyHint =
    pathname.startsWith("/admin") || pathname.startsWith("/login")
      ? "Change color theme"
      : "Change color theme (press D to toggle)"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Change color theme"
            title={hotkeyHint}
            className="rounded-full"
          >
            <SunIcon className="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
            <MoonIcon className="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
            <span className="sr-only">Change color theme</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={10} className="w-44">
        <DropdownMenuRadioGroup
          value={currentTheme}
          onValueChange={(value: string) => setTheme(value)}
        >
          <DropdownMenuLabel className="font-medium text-popover-foreground/75">
            Appearance
          </DropdownMenuLabel>
          {themes.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
