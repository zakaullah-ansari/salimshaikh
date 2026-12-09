# Dr. Salim G. Shaikh — Academic Portfolio & Single-Admin CMS

Public academic portfolio for **Dr. Salim G. Shaikh**, Associate Professor & Head of Department, **CSE (AIML)** at Anjuman-I-Islam's Kalsekar Technical Campus (**AIKTC**), New Panvel — plus a private **single-admin CMS** used to manage every fact rendered on it.

Built with **Next.js 16 (App Router)**, **Tailwind CSS v4**, **Base UI**, and **shadcn/ui** in the **Maia** visual style, inside a pnpm + Turborepo monorepo. Public pages are DB-backed with on-demand invalidation; admin writes publish through Server Actions that validate input, write an audit row, and expire the public cache in the same request.

Content accuracy note: the baseline dataset is seeded from verified AIKTC staff-profile facts only — no invented metrics, testimonials, citation counts, h-indices, or email addresses.

---

## What's inside

| Surface                  | Path                                                                                                          | Notes                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Public home (8 sections) | `/`                                                                                                           | Hero, About, Research, Publications, Methodology, Teaching, FAQ, Contact |
| Public lists & details   | `/articles`, `/articles/[slug]`, `/blogs`, `/blogs/[slug]`, `/experience`, `/achievements`, `/certifications` | DB-backed, published rows only                                           |
| SEO                      | `/sitemap.xml`, `/robots.txt`, `/opengraph-image`, `/twitter-image`                                           | Sitemap is published-only; robots disallows `/admin`, `/login`, `/api`   |
| Admin CMS                | `/admin/*`                                                                                                    | One authenticated admin; modules for every content type                  |
| Audit log                | `/admin/audit`                                                                                                | Read-only, redacted diffs, filterable                                    |
| Auth                     | `/login`                                                                                                      | Cookie session (`sg_session`), rate-limited via Upstash Redis            |

`/admin` is enforced twice: a lightweight `proxy.ts` middleware redirects requests without a session cookie to `/login`, and every admin page/Server Action re-checks the session server-side (`requireAdminOrRedirect()`). API surface does not exist by design — all mutations are Server Actions.

## Monorepo structure

```text
.
├── apps/
│   └── web/                        # Next.js 16 App Router app
│       ├── app/
│       │   ├── (public)/           # Public routes: home + lists/details
│       │   ├── (admin)/admin/      # Admin CMS (layout enforces session)
│       │   ├── (auth)/login/       # Login page
│       │   ├── layout.tsx          # metadataBase, Person JSON-LD, providers
│       │   ├── sitemap.ts          # Dynamic: static routes + published details
│       │   ├── robots.ts           # Disallows /admin, /login, /api
│       │   ├── not-found.tsx       # Custom 404
│       │   └── opengraph-image.tsx # Default social card (also twitter-image)
│       ├── components/             # layout/, public/, sections/, admin/, ui/
│       ├── lib/public/             # Cached selectors, view-model, SEO helpers
│       └── data/profile.ts         # Verified baseline facts (seed source + fallback)
├── packages/
│   ├── db/                         # @workspace/db — Prisma 6.19.3 + Neon (see its README)
│   ├── schemas/                    # @workspace/schemas — zod contracts, env schema, cache tags
│   ├── services/                   # @workspace/services — domain logic (auth, CRUD, media, audit)
│   ├── actions/                    # @workspace/actions — Server Actions + invalidation
│   ├── ui/                         # @workspace/ui — Maia-styled Base UI primitives (RTL)
│   ├── eslint-config/
│   └── typescript-config/
└── turbo.json
```

## Prerequisites

- **Node.js >= 20.9** and **pnpm 11** (via Corepack)
- A **Neon** (or compatible) PostgreSQL database — two connection strings (pooled + direct)
- **Upstash Redis** REST credentials (login rate limiting)
- **Cloudflare R2** bucket + token — optional until you want media uploads

## Quick start

```bash
corepack enable
pnpm install

# 1. Configure environment
cp apps/web/.env.example apps/web/.env.local   # fill in real values

# 2. Generate the Prisma client (offline-safe, no network needed)
pnpm --filter @workspace/db generate

# 3. Apply migrations against the direct (non-pooled) URL
pnpm --filter @workspace/db migrate:deploy

# 4. Seed the verified baseline + (first run only) bootstrap the admin
pnpm --filter @workspace/db seed

# 5. Develop
pnpm dev            # http://localhost:3000 (admin at /admin, login at /login)
```

### Environment variables (`apps/web/.env.example`)

| Variable                                                                                      | Required  | Purpose                                                                                                                              |
| --------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                                                                | yes       | **Pooled** runtime URL (host contains `-pooler`) for Prisma at request time                                                          |
| `DIRECT_URL`                                                                                  | yes       | **Direct** (non-`-pooler`) URL used by `prisma migrate dev/deploy/status` and the seed                                               |
| `SESSION_SECRET`                                                                              | yes       | ≥ 32 chars; protects the session cookie flow (`openssl rand -base64 48`)                                                             |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`                                         | yes       | Rate limiting for `/login` attempts                                                                                                  |
| `NEXT_PUBLIC_SITE_URL`                                                                        | yes       | Canonical origin (e.g. `https://www.example.com`); feeds sitemap, canonical/OG URLs, CSP                                             |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` / `R2_PUBLIC_URL` | optional  | Media uploads & public media URLs. Without these, admin login/CRUD and media browsing still work; presign/confirm/delete fail closed |
| `R2_ENDPOINT`                                                                                 | optional  | S3-compatible endpoint override (HTTPS required off-loopback)                                                                        |
| `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` / `ADMIN_SEED_NAME`                                | seed-only | One-time bootstrap of the single admin (idempotent; never resets an existing password)                                               |

Values are validated lazily on first runtime access (never at `next build` import time) and reported by **variable name only** — secret values are never logged. See `apps/web/.env.example` for the full annotated template, including the R2 bucket **CORS** JSON and the recommendation for an R2 lifecycle rule expiring unconfirmed `uploads/` objects after 1 day.

## Database commands

Run from the repo root (env is auto-loaded from `apps/web/.env.local` → root `.env.local` → `packages/db/.env.local`; shell/CI variables always win):

```bash
pnpm --filter @workspace/db generate
pnpm --filter @workspace/db migrate:dev       # local dev migration (shadow DB)
pnpm --filter @workspace/db migrate:deploy    # production/CI: apply committed migrations
pnpm --filter @workspace/db migrate:status
pnpm --filter @workspace/db seed              # idempotent, advisory-locked, single transaction
```

The seed creates missing baseline rows only (profile, settings, publications, specializations, teaching, education, FAQs) and writes audit rows; it never overwrites admin edits and never reaches the articles/blogs/experience/achievements/certifications modules, which intentionally ship with **no demo data** — publish real entries from `/admin`. See **`packages/db/README.md`** for the full persistence contract (pooled vs. direct URLs, WASM engine mode, soft-delete, append-only audit triggers, media integrity rules).

## Scripts (repo root)

| Command                        | Effect                                                                      |
| ------------------------------ | --------------------------------------------------------------------------- |
| `pnpm dev`                     | Turbo dev (`next dev -H 0.0.0.0`)                                           |
| `pnpm build`                   | Production build; runs `@workspace/db#generate` first                       |
| `pnpm typecheck` / `pnpm lint` | Strict TS + ESLint across all workspaces                                    |
| `pnpm test`                    | Vitest suites in `@workspace/services` and `@workspace/actions` (202 tests) |
| `pnpm format`                  | Prettier + Tailwind class sorting                                           |

`apps/web` additionally has `pnpm --filter web start` (`next start -H 0.0.0.0`, used by the preview).

## Public site — rendering & caching contract

- **`cacheComponents: false`** with `unstable_cache` + tag-based invalidation via `updateTag()` from admin Server Actions. ISR TTL is **300s** as a safety net for out-of-band writes; admin mutations invalidate instantly (`step11-v1` cache version).
- If the database is unreachable at request time, public pages **render the committed baseline** (`apps/web/data/profile.ts`) and log a `[public-data] … using verified static baseline` warning instead of erroring; background revalidations retain the last good value.
- Empty collections (e.g. no published articles yet) render explicit empty states; they never fabricate content.
- Article/blog details return **404** for drafts, trashed rows, or unknown slugs — with a custom "page not found" screen.
- Every public route emits canonical + OpenGraph metadata (default social card included); index pages carry `ItemList` JSON-LD; details carry `Article`/`BlogPosting` JSON-LD. Dates format day-first (`en-GB`).
- `/sitemap.xml` is rendered per request from the tag-scoped selectors, so newly published details appear in the same crawl (draft/trashed slugs never listed).

## Admin CMS

1. Seed/bootstrap the single admin (`ADMIN_SEED_*`, then sign in at `/login`).
2. `/admin` shows an overview with environment-configuration status (core/R2 groups) and module readiness. Modules: **Profile, Settings, Publications, Specializations, Articles, Blogs, Experience, Achievements, Certifications, Teaching, Education, FAQs, Media, Audit**.
3. All modules share one CRUD framework: list with search/filter/pagination, create/edit forms with zod-validated Server Actions, draft → publish → archive lifecycle, soft delete (+ restore) and reorder.
4. **Media**: direct browser PUT to R2 via a 10-minute HMAC presigned grant; the server verifies object size/Content-Type/leading magic bytes before inserting the `Media` row; alt text is required for images; items referenced anywhere (profile avatar/resume, article/blog covers, certification media, settings OG image) cannot be deleted.
5. **Audit**: every mutation writes an append-only `audit_logs` row (DB triggers reject `UPDATE`/`DELETE`/`TRUNCATE`). `/admin/audit` is read-only with filters and re-redacted diffs; list pages carry summary metadata only.
6. Sessions store only a SHA-256 hash of the token (`sg_session` cookie); idle expiry 12h, absolute expiry 7 days, rotation every 6h. Login is rate-limited per IP + hashed email (5 attempts / 15 minutes, sliding window) and fails closed when Redis is unavailable.

## Testing & verification

- `pnpm test` — unit/contract suites for services (auth, sessions, CRUD, media pipeline, audit) and actions (invalidation tags, public selectors), DB-mocked throughout.
- **CI** — `.github/workflows/ci.yml` runs on every push and on PRs to `main`: Prettier check, strict typecheck, ESLint, the full Vitest suite, and a production `pnpm build`. The pipeline requires **no secrets** — env validation is lazy at runtime, the Prisma client generates offline, and the production build prerenders against the committed baseline (with empty database-backed collections).
- Type safety is enforced at three levels: zod (boundaries), `tsc --noEmit` (all workspaces), and typed public view-models.
- End-to-end and axe-core accessibility verification are run against the production build during development (see commit history); the public contract invariants are: zero axe violations (light/dark), zero horizontal overflow at 360px, and no client JS required for content rendering.

## Deployment notes

Target: **Vercel** (app + build) with **Neon** (Postgres), **Upstash** (Redis), and **Cloudflare R2** (media). Nothing in the build needs secrets, so CI (`.github/workflows/ci.yml`) is the template for what Vercel will run.

### Vercel project settings (monorepo)

| Setting          | Value                                                                                                                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework preset | **Next.js** (auto-detected)                                                                                                                                                                                                               |
| Root Directory   | **`apps/web`** — Vercel still installs from the workspace root (pnpm lockfile) and serves `.next` from here                                                                                                                               |
| Node.js version  | **22.x**                                                                                                                                                                                                                                  |
| Build Command    | leave default (`next build`). The `prebuild` hook runs `packages/db/scripts/run-prisma.mjs generate` from `packages/db`, so the Prisma client is always fresh. (`pnpm build` at the root also works — turbo runs the same generate step.) |
| Install Command  | leave default — Vercel detects the pnpm workspace via `packageManager` in `package.json`                                                                                                                                                  |
| Output Directory | leave default                                                                                                                                                                                                                             |

### Environment variables

Set every variable from the table above for **Production and Preview** in Vercel → Settings → Environment Variables. Notes:

- `NEXT_PUBLIC_SITE_URL` must be the final canonical origin, e.g. `https://www.example.com` (HTTPS, no trailing slash). It feeds canonical/OG URLs, the sitemap, and the CSP — change it and the site re-canonicalizes on the next deploy.
- `DATABASE_URL` = Neon **`-pooler`** host; `DIRECT_URL` = Neon **direct** host. Never swap them.
- `ADMIN_SEED_*` are consumed only by the seed script — keep them in Production if you want one-command bootstraps, but delete them or leave them; they are never read by the app at runtime.
- Prefer a **separate Neon branch + separate `SESSION_SECRET` + separate Upstash Redis** for Preview deployments. Previews are reachable at public `*.vercel.app` URLs: `robots.ts` disallows indexing, but URLs are still guessable — treat previews as untrusted and do not point them at the production admin seed.

### Provisioning order (first deploy)

1. **Neon** — create the project; copy the pooled and direct connection strings.
2. **Apply migrations** against `DIRECT_URL`: `cd <repo> && cp apps/web/.env.example apps/web/.env.local` (fill in Neon URLs) → `pnpm --filter @workspace/db migrate:deploy`.
3. **Seed**: `ADMIN_SEED_EMAIL=… ADMIN_SEED_PASSWORD=… pnpm --filter @workspace/db seed` → creates baseline content and the single admin (idempotent).
4. **Upstash Redis** — create a free database in the same region as Vercel functions; copy REST URL + token.
5. **Cloudflare R2** (when enabling uploads) — create the bucket, an API token with _Object Read & Write_, a public custom domain (e.g. `media.example.com` — CNAME to the bucket per the R2 dashboard), set the bucket CORS to allow the admin origin (`PUT`, `HEAD`, `GET`; `Content-Type` header; expose `ETag`), and add a lifecycle rule deleting unconfirmed `uploads/` objects older than 1 day.
6. **Vercel** — create the project, set Root Directory `apps/web`, paste env vars, deploy.
7. **Domain** — Vercel → Domains: add apex + `www`; at your registrar point the apex at Vercel's A record and `www` at the provided CNAME (Vercel issues TLS automatically). Vercel redirects the non-canonical host to the canonical one; make sure `NEXT_PUBLIC_SITE_URL` matches the host you picked as canonical.
8. **Post-deploy smoke** — open `https://<origin>/`, `/articles`, `/experience`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image`; then `/login` → sign in → publish a real article from `/admin/articles/new` → confirm it appears on `/articles` and in the sitemap, and that `/admin/audit` recorded the change. Unpublish/delete any test rows.

### Ongoing operations

1. **Migrations** — additive only via `pnpm --filter @workspace/db migrate:dev` locally, commit `packages/db/prisma/migrations/`, apply with `migrate:deploy` before deploying code that needs it. Never `prisma db push`.
2. **Rollbacks** — Vercel instant rollback re-deploys the previous build; it does **not** roll back the database. Take a Neon snapshot/branch before risky migrations (Neon supports instant restore/branching).
3. **Sessions** — generate `SESSION_SECRET` with `openssl rand -base64 48`. Rotating it invalidates all existing sessions by design; plan for a forced re-login.
4. **Security headers** — `next.config.ts` emits CSP (script/frame/object blocked; `img-src`/`connect-src` derived per request from valid R2 origins), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production. `/admin` and `/login` additionally send `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`. Keep these even if the platform also sets its own.
5. **Indexing** — `robots.ts` disallows `/admin`, `/login`, `/api`; after the first production deploy, verify `https://<origin>/sitemap.xml` and `https://<origin>/robots.txt` by hand, then submit the sitemap in Google Search Console.
6. **Turbo globalEnv** — `turbo.json` lists all deployment env vars so cache keys change when they do; if you add a new secret, add it there too (name only).
7. **Baseline fallback** — if Neon is briefly unavailable, the public site keeps serving the committed baseline (with a `[public-data]` warning logged); admin and auth fail closed until the DB returns.

## Design system — shadcn Maia (`b2op2b03n`)

Base `@base-ui/react` primitives, **Maia** style, `neutral` base color with `green` theme (light primary `oklch(0.527 0.154 150.069)`), Inter Variable (bundled via `@fontsource-variable/inter`), Lucide icons, `inverted-translucent` menus, `rtl: true`, default radius. Layered canvas = neutral page backdrop beneath raised `--card` surfaces; deep-emerald `--primary-deep` bands stay ≥ 4.5:1 in both themes; CSS-only motion collapses under `prefers-reduced-motion: reduce`; all custom layout code uses logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `start-*`, `text-start` …) behind Base UI's `DirectionProvider` — flip `<html dir>` to `"rtl"` for an RTL locale.

## Keyboard & accessibility

- **`D`** toggles light/dark theme outside form fields/menus; first **`Tab`** reveals a skip-to-content pill.
- Sticky nav highlights the section in view; publication filters announce counts via `aria-live`.
- FAQ accordion supports Tab/Enter/Space and APG arrow-key navigation with visible `focus-visible` rings.
- Icon-only buttons carry explicit `aria-label`s; the public contract is verified axe-clean in light and dark modes.

## Editing baseline content

All verified biography facts, education, specializations, publications, courses, FAQs, navigation, and links live in **`apps/web/data/profile.ts`** as typed exports. It serves two roles: the **seed source** for the CMS baseline, and the **build/runtime fallback** when the database is unavailable. Day-to-day content changes should happen in `/admin`, not in the file — edits to `profile.ts` require a reseed/redeploy to become visible.

Only verified facts are included. Citation counts, h-index, and co-author lists are intentionally absent; `scholarLink`/`linkedInLink` use scoped search URLs until canonical profile URLs are available.

## Repository conventions

- `apps/web/app/(public|admin|auth)` route groups; **Server Components by default**, client islands only where interactive.
- Services/actions never import across packages without going through `@workspace/db` / `@workspace/schemas` / `@workspace/services` contracts; `server-only` guards server modules.
- No `prisma db push`; migrations are committed SQL under `packages/db/prisma/migrations`.
- Generated Prisma client (`packages/db/src/generated/`) is gitignored and rebuilt by `pnpm build`.
