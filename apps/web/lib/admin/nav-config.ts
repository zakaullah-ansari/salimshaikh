import type { LucideIcon } from "lucide-react"
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  FileText,
  FlaskConical,
  GraduationCap,
  Images,
  LayoutDashboard,
  MessageCircleQuestion,
  NotebookPen,
  School,
  ScrollText,
  Settings2,
  UserRound,
} from "lucide-react"

export type AdminNavGroup = "Workspace" | "Content" | "System"

export interface AdminNavItem {
  slug: string
  href: string
  label: string
  description: string
  group: AdminNavGroup
  icon: LucideIcon
  /** Phase 6 step that delivers full CRUD for this module. */
  step: number
  /** True once the static admin route ships (Steps 5–9 all shipped). */
  implemented: boolean
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  "Workspace",
  "Content",
  "System",
]

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    slug: "overview",
    href: "/admin",
    label: "Overview",
    description: "Environment readiness and workspace shortcuts.",
    group: "Workspace",
    icon: LayoutDashboard,
    step: 3,
    implemented: true,
  },
  {
    slug: "profile",
    href: "/admin/profile",
    label: "Profile",
    description: "Hero, bio, socials, alma maters, workflow, and standards.",
    group: "Workspace",
    icon: UserRound,
    step: 7,
    implemented: true,
  },
  {
    slug: "settings",
    href: "/admin/settings",
    label: "SEO & settings",
    description: "Site URL, search metadata, and social share image.",
    group: "Workspace",
    icon: Settings2,
    step: 7,
    implemented: true,
  },
  {
    slug: "publications",
    href: "/admin/publications",
    label: "Publications",
    description: "Journal, conference, and book-chapter publications.",
    group: "Content",
    icon: BookOpen,
    step: 5,
    implemented: true,
  },
  {
    slug: "specializations",
    href: "/admin/specializations",
    label: "Specializations",
    description: "Research focus areas shown on the public portfolio.",
    group: "Content",
    icon: FlaskConical,
    step: 6,
    implemented: true,
  },
  {
    slug: "articles",
    href: "/admin/articles",
    label: "Articles",
    description: "Editorial and technical articles.",
    group: "Content",
    icon: FileText,
    step: 6,
    implemented: true,
  },
  {
    slug: "achievements",
    href: "/admin/achievements",
    label: "Achievements",
    description: "Awards, grants, patents, and recognitions.",
    group: "Content",
    icon: Award,
    step: 6,
    implemented: true,
  },
  {
    slug: "blogs",
    href: "/admin/blogs",
    label: "Blogs",
    description: "Long-form posts with reading-time calculation.",
    group: "Content",
    icon: NotebookPen,
    step: 6,
    implemented: true,
  },
  {
    slug: "certifications",
    href: "/admin/certifications",
    label: "Certifications",
    description: "Professional certifications and credentials.",
    group: "Content",
    icon: BadgeCheck,
    step: 6,
    implemented: true,
  },
  {
    slug: "teaching",
    href: "/admin/teaching",
    label: "Teaching",
    description: "Undergraduate and postgraduate courses taught.",
    group: "Content",
    icon: GraduationCap,
    step: 6,
    implemented: true,
  },
  {
    slug: "education",
    href: "/admin/education",
    label: "Education",
    description: "Degrees, institutions, and doctoral credentials.",
    group: "Content",
    icon: School,
    step: 6,
    implemented: true,
  },
  {
    slug: "experience",
    href: "/admin/experience",
    label: "Experience",
    description: "Academic and administrative appointments.",
    group: "Content",
    icon: Briefcase,
    step: 6,
    implemented: true,
  },
  {
    slug: "faqs",
    href: "/admin/faqs",
    label: "FAQs",
    description: "Collaboration and supervision questions.",
    group: "Content",
    icon: MessageCircleQuestion,
    step: 6,
    implemented: true,
  },
  {
    slug: "media",
    href: "/admin/media",
    label: "Media library",
    description: "R2-backed images and resume PDF with alt text.",
    group: "System",
    icon: Images,
    step: 8,
    implemented: true,
  },
  {
    slug: "audit",
    href: "/admin/audit",
    label: "Audit log",
    description:
      "Append-only trail of sign-ins, uploads, and redacted content changes.",
    group: "System",
    icon: ScrollText,
    step: 9,
    implemented: true,
  },
] as const

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin"
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function findNavItemBySlug(slug: string): AdminNavItem | undefined {
  return ADMIN_NAV_ITEMS.find((item) => item.slug === slug)
}

export function findNavItemByPath(pathname: string): AdminNavItem | undefined {
  const matches = ADMIN_NAV_ITEMS.filter((item) =>
    isNavItemActive(pathname, item.href)
  )
  return matches.sort((a, b) => b.href.length - a.href.length)[0]
}
