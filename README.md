# Dr. Salim G. Shaikh — Academic Portfolio

Professional academic portfolio for **Dr. Salim G. Shaikh**, Associate Professor & Head of Department, **CSE (AIML)** at Anjuman-I-Islam's Kalsekar Technical Campus (**AIKTC**), New Panvel.

Built with **Next.js (App Router)**, **Tailwind CSS v4**, **Base UI**, and **shadcn/ui** in the **Maia** visual style inside a pnpm + Turborepo monorepo. Page composition takes inspiration from the [UIAble Personal Portfolio template](https://uiable.com/templates/portfolio/person-portfolio-shadcn-nextjs-template), adapted to academic content with strictly verified facts (no fabricated metrics, testimonials, retainers, or vanity numbers).

---

## Page Composition (UIAble-inspired → Academic)

| Order | Section (`id`)                     | UIAble pattern adapted                                                                                   | Verified academic content                                                                              |
| ----- | ---------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1     | **Hero** (`#top`)                  | Status pill → greeting → two-tone H1 → dual CTAs → overlapping avatar trust stack; floating glass badges | HoD status, alma-mater seals (AU / SP / BA), Ph.D. & Elsevier 2023 floating badges, thesis capsule     |
| —     | **Affiliation Strip**              | "Featured in" logo band                                                                                  | AIKTC, Amity Jaipur, SPPU, BAMU, Elsevier, Springer, IJCET                                             |
| 2     | **About** (`#about`)               | Split bio + checkmark credentials beside portrait/identity card + stat band                              | 3 bio paragraphs, checkmark degrees, Education Journey timeline, deep-emerald derived stat band        |
| 3     | **Research** (`#research`)         | "Core Specialization" asymmetric bento with embedded mini-visuals                                        | Flagship Dengue pipeline + 5 specialization cards with schematic diagrams + collaboration tile         |
| 4     | **Publications** (`#publications`) | Numbered cards + segmented pill filter toggle                                                            | 4 selected publications (2016–2023), live topic filter (`all` / Dengue / Recommenders / IoT)           |
| 5     | **Methodology** (`#methodology`)   | `01`–`04` numbered process roadmap + standards checklist side panel                                      | Research progression grounded in the 2022 reviews, doctoral thesis, 2023 Elsevier paper, and AIKTC HoD |
| 6     | **Teaching** (`#teaching`)         | Split summary tiles + numbered discipline list                                                           | 4 category tiles (2 courses each) + 8 courses in a semantic `ul.divide-y` Maia container               |
| 7     | **FAQ** (`#faq`)                   | Sticky intro + CTA card beside accordion                                                                 | 5 factual Q&As (research, thesis, venues, role, courses) with Base UI Maia Accordion                   |
| 8     | **Contact** (`#contact`)           | Final CTA banner with concentric rings + 3 check items + action cards                                    | Collaboration topics, verified department address, scoped Scholar & LinkedIn lookup cards              |

## Monorepo Structure

```text
.
├── apps/
│   └── web/                        # Next.js 16 App Router portfolio
│       ├── app/
│       │   ├── layout.tsx          # SEO metadata, Person JSON-LD, ThemeProvider, DirectionProvider, Navbar/Footer
│       │   ├── page.tsx            # 8-section UIAble-inspired composition
│       │   └── icon.svg            # Maia green monogram favicon
│       ├── components/
│       │   ├── layout/             # Sticky pill Navbar (scroll-spy + mobile Sheet) & Footer
│       │   ├── sections/           # hero, about, research, publications, methodology, teaching, faq, contact
│       │   ├── research-visuals.tsx      # Schematic bento diagrams (no invented data values)
│       │   ├── publication-card.tsx
│       │   ├── publication-explorer.tsx  # Client-side pill topic filter
│       │   ├── section-heading.tsx       # Hairline / pill eyebrow + two-tone editorial heading
│       │   ├── mode-toggle.tsx     # Light / Dark / System (inverted-translucent Maia menu)
│       │   └── theme-provider.tsx  # next-themes + "D" keyboard shortcut
│       └── data/
│           └── profile.ts          # Typed single source of truth for all profile content
└── packages/
    ├── ui/                         # @workspace/ui — shadcn Base UI primitives (Maia style, RTL-aware)
    │   ├── components.json         # style: base-maia, rtl: true, menuColor: inverted-translucent
    │   └── src/
    │       ├── components/         # accordion, avatar, badge, button, card, direction, dropdown-menu, separator, sheet
    │       ├── lib/utils.ts        # cn helper
    │       └── styles/globals.css  # Preset b2op2b03n tokens, layered canvas, motion & grid utilities
    ├── eslint-config/              # Shared ESLint flat configs
    └── typescript-config/          # Shared strict TS configs
```

## Design System — shadcn Maia (`b2op2b03n`)

The preset code `b2op2b03n` (from `shadcn init --preset b2op2b03n --template next --monorepo --rtl --pointer`) decodes via `shadcn/preset` to:

| Option                 | Value                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| Base primitive library | `base` (`@base-ui/react`)                                                                                   |
| Style                  | `maia`                                                                                                      |
| Base color             | `neutral`                                                                                                   |
| Theme & chart color    | `green` (`oklch(0.527 0.154 150.069)` light primary)                                                        |
| Font                   | `inter` (headings inherit Inter)                                                                            |
| Icon library           | `lucide` (`lucide-react`)                                                                                   |
| Menu color / accent    | `inverted-translucent` / `subtle`                                                                           |
| Radius                 | `default` (`0.625rem` → `rounded-2xl` = `1.125rem`, `rounded-3xl` = `1.375rem`, `rounded-4xl` = `1.625rem`) |
| Flags                  | `rtl: true`, `pointer: true`                                                                                |

### Maia Mapping Conventions Used

- **Shape:** `rounded-2xl` / `rounded-3xl` cards and containers; `rounded-full` / `rounded-4xl` pill buttons, navigation links, and badges; `rounded-xl` icon chips.
- **Spacing:** generous card padding (`--card-spacing: --spacing(6)` to `--spacing(8)`), `gap-6` / `gap-8` grids, `py-20` / `py-24` section rhythm on `max-w-7xl` containers; 12-column splits are scoped to `lg:grid-cols-12` only.
- **Layered canvas (UIAble-inspired):** soft neutral page `--background` (`oklch(0.965)` light / `oklch(0.125)` dark) beneath crisp raised `--card` surfaces (`oklch(1)` light / `oklch(0.19)` dark) and muted inner wells, all driven by semantic tokens so dark mode needs no ad-hoc overrides.
- **Elevation:** `shadow-xs` / `shadow-sm` resting elevation with `hover:shadow-md transition-shadow`, soft `ring-1 ring-foreground/8` borders, and `rounded-3xl` blurred gradient halos behind the hero stage.
- **Accessible tints:** `--primary-soft`, `--primary-strong`, and `--primary-deep` (deep emerald stat/CTA band) keep text at WCAG AA contrast (≥ 4.5:1) in both light and dark modes.
- **CSS-only motion:** `@utility animate-fade-up`, `animate-float-slow`, `animate-float-delayed`, and `bg-dotted-grid` avoid client JS overhead and collapse under `prefers-reduced-motion: reduce`.
- **RTL readiness:** all custom layout code uses logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `rounded-s-*`) and wraps the app in Base UI's `DirectionProvider`. Content is English so `<html lang="en" dir="ltr">` is used; switch both `dir` and `DirectionProvider direction` to `"rtl"` when serving an RTL locale.
- **Offline-safe font:** Inter Variable is bundled via `@fontsource-variable/inter` from npm (no runtime or build-time request to Google Fonts). `--font-inter` feeds `--font-sans` and `--font-heading` in `globals.css`.

## Getting Started

Requires **Node.js >= 20.9** and **pnpm 11** (via Corepack).

```bash
corepack enable
pnpm install
pnpm dev          # Starts Next.js on http://0.0.0.0:3000
```

### Verification Commands

```bash
pnpm typecheck    # Strict TypeScript across @workspace/ui and web
pnpm lint         # ESLint across all workspaces
pnpm build        # Turborepo production build (next build)
pnpm format       # Prettier + Tailwind class sorting
```

## Editing Content (`apps/web/data/profile.ts`)

All biography text, education, research areas, publications, courses, navigation, links, and UIAble block content live in **`apps/web/data/profile.ts`** as typed exports — components contain no hard-coded profile facts:

- `profile`, `navigation`, `scholarLink`, `linkedInLink`, `socialLinks`
- `education`, `almaMaters`, `affiliationStrip`
- `researchAreas` (with `eyebrow`, `visual`, `wide`, `flagship` bento metadata)
- `publicationFilters`, `publications`, `courses`
- `researchWorkflow`, `processStandards`, `faqs`
- `academicStats` (derived dynamically from `education.length`, `publications.length`, and `courses.length`)

### Adding a Portrait Photo

Place a headshot in `apps/web/public/portrait.jpg` and follow the inline comment in `apps/web/components/sections/hero-section.tsx` to swap the central `SS` monogram medallion for a `next/image` `<Image>` inside the stage.

### Data Integrity

Only facts from the supplied AIKTC staff profile / Scholar summary are included. Citation counts, h-index, co-author lists, and email addresses were intentionally **not** invented.

### Replacing Placeholder Profile Lookups

`scholarLink` and `linkedInLink` currently use scoped search queries so they work out of the box without guessing profile IDs. When canonical URLs are available, update them in `apps/web/data/profile.ts`:

```ts
export const scholarLink: SocialLink = {
  platform: "scholar",
  label: "Google Scholar",
  href: "https://scholar.google.com/citations?user=YOUR_SCHOLAR_ID",
  description: "Publications, citations & research record",
}

export const linkedInLink: SocialLink = {
  platform: "linkedin",
  label: "LinkedIn",
  href: "https://www.linkedin.com/in/YOUR_LINKEDIN_SLUG",
  description: "Academic leadership & professional network",
}
```

### Adding Co-authors or DOIs

Each `Publication` supports an optional `authors?: string[]` field. When populated on an entry in `publications`, `PublicationCard` automatically renders the author list with a users icon.

## Adding More shadcn Components

Run the shadcn CLI from `packages/ui` (it reads `packages/ui/components.json` and places Maia + RTL components into `packages/ui/src/components`):

```bash
pnpm --filter @workspace/ui exec shadcn add accordion tabs tooltip
```

Import them in `apps/web` via `@workspace/ui/components/<component>`.

## Keyboard & Accessibility

- Press **`D`** anywhere outside form fields/menus to toggle light/dark theme.
- First **`Tab`** reveals a **Skip to main content** pill link.
- Sticky navigation highlights the section currently in view (`aria-current="location"`).
- Publication filters expose `aria-pressed` and announce result counts via `aria-live="polite"`.
- FAQ accordion headers support **`Tab`**, **`Enter` / `Space`**, plus WAI-ARIA APG **`↑` / `↓` / `Home` / `End`** navigation with visible `focus-visible` rings.
- Icon-only buttons include explicit `aria-label`s and visible `focus-visible` rings.
- `prefers-reduced-motion: reduce` disables smooth scrolling, float/fade animations, and transitions.
