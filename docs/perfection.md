# Perfection Roadmap — Dr. Salim G. Shaikh Academic Portfolio

**North star:** this site is the product, the demo, and the case study — the reference implementation for a future academic-portfolio SaaS. It ships **live, measured, secure, real, and fast**, or it ships nothing. "Perfect" is not a finish line; it is a discipline of small, verified steps.

Status: **baseline engineered; not yet live; content not yet real.** This document is the contract for closing that gap. As of commit `74c455e` (2026-12-09).

---

## 0. Ground rules (the constitution)

1. **No fabricated anything.** No invented metrics, citations, or affiliations — ever. If a number isn't verified, it doesn't ship. (Current seed already obeys this.)
2. **Accessibility is a contract, not a hope.** Zero axe violations in light and dark at every viewport, or we fix it.
3. **Performance is a budget.** Every PR keeps Lighthouse ≥ 95 (Performance/Accessibility/Best Practices/SEO) and Core Web Vitals in the "good" band. Regression = failed build.
4. **Privacy-respecting by default.** No third-party tracking pixels. Self-hosted or privacy-friendly analytics only.
5. **Reversible everything.** Feature-flag risky work; migrations are additive; rollback = previous Vercel deployment + Neon branch restore.
6. **The admin is the only write path.** No ad-hoc SQL on prod; no demo content left in prod drafts.
7. **Honest empty states over fake content.** An empty `/articles` is correct until real writing exists.
8. **Boring technology, executed with taste.** No framework rewrites. Depth over novelty.

## 1. Definition of "done" for this milestone ("Site Perfection v1")

- [ ] Live on a custom domain over HTTPS; canonical redirects correct; HSTS on.
- [ ] Google Search Console verified; sitemap submitted; indexing confirmed.
- [ ] Real, verified content published (portrait, canonical Scholar/LinkedIn/ORCID, DOIs where they exist — no placeholder search URLs).
- [ ] Lighthouse ≥ 95 all categories; LCP < 2.0s on 4G; zero axe violations (light/dark, 360px + 1440px).
- [ ] Uptime monitor + error alerting active; a documented restore drill (Neon branch restore) has been executed at least once.
- [ ] E2E suite runs in CI on every push; dependency scanning enabled; Lighthouse CI budget enforced.
- [ ] Legal basics: privacy page, accessibility statement, SECURITY.md, security.txt.
- [ ] A written launch checklist signed off by the owner (Dr. Shaikh approves every fact that goes public).

## 2. Current state snapshot (verified 2026-12-09, branch `arena/7e04666e-salimshaikh`, base `e9567d4`)

**What is real and verified**

- 13 commits, 355 files; `main` untouched — everything lives on the feature branch.
- Production build green; CI green (`.github/workflows/ci.yml`: Prettier, typecheck, ESLint, 202 Vitest tests, production build — no secrets required).
- Public site: ISR (300s) + `unstable_cache` + `updateTag` invalidation; DB-backed home; baseline fallback when DB unreachable (verified live); articles/blogs list + details with `Article`/`BlogPosting` JSON-LD; experience timeline; achievements; certifications; custom 404; sitemap (published-only, per-request); robots (disallows `/admin`, `/login`, `/api`); 1200×630 OG card.
- Admin: single-admin session (SHA-256 token hash, 12h idle / 7d absolute / 6h rotation), rate-limited login (5/15min per IP+hashed email, fail-closed), double-enforced `/admin` (middleware + server-side check), full CRUD for 14 modules, audit log (append-only, redacted, read-only viewer), media pipeline (presigned PUT → server verifies size/MIME/magic bytes → insert).
- Security headers: CSP (script/frame/object blocked; R2-derived img/connect), nosniff, frame-deny, Referrer-Policy, Permissions-Policy, HSTS (prod), no-store + no-referrer on `/admin`+`/login`.
- Accessibility: axe-clean (light/dark, 360/1440px) in dev E2E; focus-visible rings; reduced-motion respected; RTL-ready logical properties.
- Ops: `.env.example` annotated; lazy env validation (names-only errors); turbo `globalEnv`; `prebuild` regenerates the Prisma client offline; deploy runbook in `README.md` (Vercel monorepo settings + Neon provisioning order + smoke checklist).

**What is NOT done (honest gap register)**

| #   | Gap                                                                                 | Severity | Why it matters                                                                 |
| --- | ----------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| G1  | Not merged to `main`; no PR                                                         | P0       | Nothing exists in the world until it merges                                    |
| G2  | Not deployed; no domain; no production DB                                           | P0       | A site that isn't live has no users, no indexing, no feedback                  |
| G3  | Placeholder Scholar/LinkedIn URLs (search-query strings)                            | P0       | Canonical profiles are the point of a portfolio; placeholders undermine trust  |
| G4  | No portrait photo (public/ has only `.gitkeep`)                                     | P0       | The hero's central medallion is a monogram; real face = real product           |
| G5  | No observability: no uptime check, no error tracking, no CWV data                   | P1       | "It broke and nobody knew" is the single most common failure of personal sites |
| G6  | E2E harness exists but lives outside the repo (`/tmp`); not in CI                   | P1       | Regressions will ship silently; the safety net must move into the repo         |
| G7  | No Lighthouse CI / performance budget                                               | P1       | Perf rot is invisible until users leave                                        |
| G8  | No dependency scanning (Renovate/Dependabot), no `pnpm audit` gate                  | P1       | Supply-chain is a standard, not a paranoia                                     |
| G9  | No backup/restore drill (Neon branch restore untested)                              | P1       | Untested backups are not backups                                               |
| G10 | No legal/hygiene pages: privacy, a11y statement, SECURITY.md, security.txt, LICENSE | P2       | Professional products carry these; academics notice                            |
| G11 | No RSS/Atom feed                                                                    | P2       | Academics and feed-readers expect it; trivial to add                           |
| G12 | No print stylesheet (professors print CVs/sites)                                    | P2       | Print is a first-class academic workflow                                       |
| G13 | No Search Console verification / sitemap submission                                 | P2       | Zero indexing until submitted                                                  |
| G14 | Seed content sparse (4 publications, no articles)                                   | P2       | "Perfect" requires real writing/publications, owner-approved                   |
| G15 | No ORCID anywhere; DOIs not linked where they exist                                 | P2       | Identity disambiguation for academics; IEEE/Elsevier expect it                 |
| G16 | No per-article OG images                                                            | P3       | Social cards for shared articles; nice-to-have                                 |
| G17 | Admin has no TOTP 2FA                                                               | P3       | Single-admin threat model is low, but 2FA is table stakes for "elite"          |
| G18 | No privacy-friendly analytics (Vercel Analytics is fine)                            | P2       | Without numbers you're guessing; with GA pixels you're betraying rule 4        |

## 3. Phased plan

Sizes: **S** ≈ ≤1 day, **M** ≈ 2–4 days, **L** ≈ 1–2 weeks. Owners: **[A]** = agent/engineer, **[O]** = owner (Dr. Shaikh), **[A+O]** = pair.

### Phase 0 — Ship it (P0) · target: days 1–3

0.1 **PR & merge to `main`** (S, A) — open `arena/7e04666e-salimshaikh` → `main`: summary of Steps 1–12, CI/docs/deploy hardening; squash-merge only after CI green on the merge result.
0.2 **Create production Neon project** (S, O→A) — free tier; capture pooled/direct URLs; store in Vercel env (never in git).
0.3 **Vercel project** (S, A+O) — Root Directory `apps/web`, Node 22, framework preset Next.js; paste env vars (Prod+Preview); deploy.
0.4 **Migrations + seed on prod** (S, A) — `migrate:deploy` + `ADMIN_SEED_* pnpm --filter @workspace/db seed`; verify `/login` works for the single admin.
0.5 **Domain** (S, O) — pick canonical host (apex vs `www`), DNS A/CNAME to Vercel, HTTPS auto; set `NEXT_PUBLIC_SITE_URL` to the canonical origin; redeploy.
0.6 **First production smoke** (S, A) — checklist from README §Deployment: `/`, `/articles`, `/experience`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image`, `/login` → publish a real article → appears + audit row → unpublish test content.
0.7 **Owner content audit** (M, O→A) — replace placeholder Scholar/LinkedIn with canonical URLs; upload portrait via `/admin/media`; set `profile.portraitMediaId`; extend seed publications list with DOIs after owner verification (target: all 4 + any new verified entries).

**Acceptance:** site live at canonical HTTPS URL; seeded content visible; admin login works; preview deploys work; audit log records the first publish.

### Phase 1 — Observe & prove (P1) · target: days 4–7

1.1 **Uptime monitoring** (S, A) — UptimeRobot or Better Stack free tier: `https://<origin>/` (1-min interval) + `https://<origin>/login` (5xx alert) → email/SMS to owner.
1.2 **Error tracking** (S, A) — Sentry free tier (`@sentry/nextjs`): capture server errors on prod with PII scrubbed (no form bodies, no session cookies); alert on new issue type. Gate behind `SENTRY_DSN` so preview/dev stay silent.
1.3 **Web Vitals** (S, A) — enable Vercel Speed Insights + Analytics (privacy-friendly, no cookies); define p75 LCP/INP/CLS targets on mobile 4G: **< 2.0s / < 200ms / < 0.1**.
1.4 **Backup/restore drill** (S, A) — Neon: create branch `restore-drill` from prod, restore a deleted row locally, document time-to-recover in `docs/runbooks/restore.md`. Repeat quarterly (calendar reminder).
1.5 **Log drain decision** (S, A) — Vercel log drain → (Axiom/Better Stack free) for `[public-data]` fallbacks and `ratelimit.unavailable` events; alert if fallback warnings > 0 for 10 minutes.

**Acceptance:** owner gets paged (or emailed) within 5 min of a synthetic 5xx; CWV dashboard exists; restore drill documented with measured RTO.

### Phase 2 — Harden forever (P1) · target: week 2

2.1 **E2E into CI** (M, A) — port the dev E2E harness into the repo: `apps/web/e2e/` (Playwright), PGlite-seeded production build served on a CI port; runs on every PR and push to `main`: login → publish → visibility → sitemap → axe (light/dark) → 360px overflow = **0** → zero console errors. Block merge on red.
2.2 **Lighthouse CI** (S, A) — `@lhci/cli` against the built app in CI; assert ≥ 95 on all four categories; upload report artifact to the run summary.
2.3 **Dependency scanning** (S, A) — Renovate config (`renovate.json`: weekly, automerge patch/minor for dev-deps only, group pinned Prisma/argon2 upgrades for review) + `pnpm audit --audit-level high` as a CI job; GitHub secret-scanning turned on in repo settings.
2.4 **SECURITY.md + security.txt** (S, A) — private disclosure channel, scope, safe-harbor; `public/.well-known/security.txt` (machine-readable).
2.5 **Header regression test** (S, A) — a tiny CI check (or Vitest against `next.config.ts` output) asserting CSP/HSTS/frame headers stay present; prevents accidental regressions via `next.config.ts` edits.
2.6 **Dependency & engine audit trail** (S, A) — record current dependency set hash in `docs/runbooks/dependencies.md` once, then Renovate keeps it honest.

**Acceptance:** PR cannot merge with failing E2E/Lighthouse; Renovate opens its first weekly PR; `security.txt` validates at `https://<origin>/.well-known/security.txt`.

### Phase 3 — Real content & delight (P2) · target: week 3

3.1 **Publication depth** (M, O→A) — owner supplies DOIs/ISBNs; `/admin/publications` entries carry `doi` (schema already supports it → public cards link `https://doi.org/<doi>`); verify all Scholar links resolve to real papers.
3.2 **ORCID** (S, O→A) — add `orcid` to profile (schema + admin profile form + Person JSON-LD `sameAs` + footer icon). Disambiguates "Salim G. Shaikh" forever.
3.3 **RSS/Atom feed** (S, A) — `/feed.xml` route emitting RSS 2.0 for published articles + blogs (ISR 300s, same tags); `<link rel="alternate">` in head; advertised in footer alongside Scholar/LinkedIn.
3.4 **Print stylesheet** (M, A) — `@media print`: single-column, black-on-white, hide nav/footer/ornaments, expand URLs after link text, force page breaks before sections, include contact block. Acceptance: print `/` and `/articles/<slug>` from Chrome → professional paper pages.
3.5 **Per-article OG images** (S, A) — `/articles/[slug]/opengraph-image.tsx` generating title cards (same design system as default OG).
3.6 **Search Console** (S, O→A) — verify domain property; submit sitemap; request indexing of `/` and each published detail; monitor coverage weekly.
3.7 **Real writing, gently** (L, O) — a publishing cadence (≥ 1 substantive piece/month) is the entire SEO strategy; the CMS makes it one form-fill away. Not code — a calendar.
3.8 **Accessibility statement + privacy page** (S, A) — `/accessibility`, `/privacy` (plain language: what's stored — nothing about visitors; admin-only cookies; no analytics cookies), linked in footer.

**Acceptance:** Lighthouse unchanged; feed validates (W3C/validator); print output reviewed by owner; articles OG cards render; Search Console shows coverage > 0.

### Phase 4 — Legal, governance & hygiene (P2) · target: week 4

4.1 **LICENSE decision** (S, O) — code (MIT) vs content (CC BY 4.0) vs both; add `LICENSE` files; keep portrait/photography rights with owner.
4.2 **SECURITY.md** (if not done in 2.4) + **privacy** final pass.
4.3 **Changelog / release discipline** (S, A) — `CHANGELOG.md` with Keep-a-Changelog format; every Phase item that ships gets an entry; tag `v1.0.0` at Site Perfection v1.
4.4 **Performance budget file** (S, A) — `lighthouserc.json` + `docs/runbooks/performance.md` stating the budget and how to measure locally (`pnpm build && npx lhci autorun`).
4.5 **Admin 2FA (TOTP)** (M, A) — optional but elite: `ADMIN_TOTP_SECRET` env → `/login` second factor (otplib), recovery codes in audit-safe storage; off by default, owner opts in. _Decision required: include or defer to SaaS phase._

**Acceptance:** `git tag v1.0.0` pushed; CHANGELOG complete; LICENSE present; owner signs the launch checklist.

### Phase 5 — The bridge to SaaS (P2) · after Perfection v1 ships

Not perfection — positioning. One week of design work, zero product code yet.

- **ADR-001 Multi-tenancy model**: shared-schema + `tenant_id` everywhere vs schema-per-tenant vs instance-per-tenant (Vercel/Neon economics favor shared-schema at <100 tenants); data isolation tests; tenant-scoped cache tags.
- **ADR-002 Auth for tenants**: build on the existing session service (argon2id, rotation) + invite flow vs Clerk/Auth.js — decide by time-to-first-customer, not purity.
- **ADR-003 Billing**: Stripe Checkout + customer portal; price hypothesis (free for students? ₹/$ 6–10/mo pro?); academic discount via `.ac.in` email verification.
- **ADR-004 Product shape**: templates (Maia variant set), custom domains (Vercel domain API — already proven by this deploy), subpath vs subdomain, per-tenant OG cards, per-tenant analytics opt-in.
- **Pilot plan**: 3–5 AIKTC colleagues get hardened manual copies (this repo, one deploy each, seeded with their verified data, 60-day feedback window) → interview → iterate → then write multi-tenant v1.
- **Waitlist**: a `/for-academics` or external landing page with email capture (no fake urgency, no dark patterns — rule 1 applies to marketing).

**Acceptance for Phase 5:** three ADRs merged; pilot deployed to ≥ 3 real academics; interview notes written; go/no-go decision recorded.

## 4. Sequencing & cadence (full-time, modest budget)

Budget envelope: domain (~₹800–1,200/yr) + optional Vercel Pro ($20/mo, only if analytics/commercial posture requires; Hobby is fine for a personal academic site to start) + Neon free + Upstash free + R2 free (10 GB) + Sentry free ≈ **₹0–1,800/mo** — comfortably inside ₹2–5k.

| Week | Focus                   | Ships                                                            |
| ---- | ----------------------- | ---------------------------------------------------------------- |
| 1    | Phase 0 + Phase 1       | `main` merged; site live; uptime + Sentry; first real publish    |
| 2    | Phase 2 + start Phase 3 | E2E/Lighthouse/Renovate gates; portrait + canonical URLs + ORCID |
| 3    | Phase 3                 | DOIs, RSS, print, Search Console, privacy/a11y pages             |
| 4    | Phase 4 (+ buffer)      | LICENSE, CHANGELOG, `v1.0.0` tag, launch sign-off                |
| 5+   | Phase 5                 | ADRs + pilot outreach (owner's network)                          |

Slip = cut scope from Phase 3/4, never from Phase 0/1/2. A live site with eyes is the foundation; everything else is ornament.

## 5. Gaps only the owner can close

1. Canonical **Google Scholar** URL (`scholar.google.com/citations?user=...`) and canonical **LinkedIn** URL.
2. **Portrait** photograph (authentic, well-lit, 1200px+) uploaded via `/admin/media`.
3. **ORCID** iD (free to register at orcid.org) — recommended.
4. **Publications with DOIs** verified against Scholar/Elsevier/Springer; permission to publish.
5. **Domain** name choice (e.g. `salimshaikh.com` / `drsalimshaikh.com` / institution subpath).
6. **Approval** of every published fact (the launch checklist is signed in writing).
7. Decision on **2FA** (Phase 4.5) and on the **SaaS bridge** timing (Phase 5).

## 6. Anti-goals (explicit non-features)

- No blog comments, no newsletter popup, no cookie banners (no cookies for visitors), no "Subscribe!" modals.
- No fabricated press/awards/metrics section. Ever.
- No client-side framework rewrite or "replatforming" — Next.js stays.
- No multi-tenant build before the pilot validates demand (Phase 5 only).
- No vanity redesigns — the design system is done; change it only with a written rationale.
- No analytics beyond privacy-friendly, aggregate signals.

## 7. Weekly scoreboard (track honestly)

| Metric                               | Target                               | Source                   |
| ------------------------------------ | ------------------------------------ | ------------------------ |
| Lighthouse (mobile) Perf/A11y/BP/SEO | ≥ 95 / 100 / 100 / 100               | Lighthouse CI artifact   |
| axe violations                       | 0                                    | CI E2E                   |
| Horizontal overflow                  | 0px at 360/390/768/1440              | CI E2E                   |
| Uptime (prod)                        | ≥ 99.9%                              | Uptime monitor           |
| CWV p75 (mobile 4G)                  | LCP < 2.0s · INP < 200ms · CLS < 0.1 | Speed Insights           |
| Indexed URLs                         | 100% of published details            | Search Console           |
| Time-to-first-publish for owner      | < 5 minutes                          | Manual stopwatch, once   |
| MTTR for detected incident           | < 1 hour                             | Sentry/Uptime timestamps |

## 8. Risks & honest caveats

- **"Perfect" is unattainable; this plan defines the 95% that compounds.** The last 5% is content quality and reputation — not code.
- **Single admin = single point of failure/compromise.** Mitigate: TOTP option (4.5), strong seed password, session rotation (already), quarterly restore drill.
- **Neon free tier hibernates?** No — Neon free suspends compute after 5 min idle; cold starts add ~1s on next query. Acceptable; note in monitoring (first-request latency spikes are expected, not a regression). Upgrade to Neon paid (₹ scale) if it bothers you.
- **Vercel Hobby is non-commercial.** If the site ever carries ads/paid links/sells anything, move to Pro. Academic blogging = fine on Hobby.
- **Scholar scraping is against Google's ToS** — that's why canonical URLs are owner-supplied, never auto-fetched.

## 9. Changelog for this document

- 2026-12-09 — v1.0.0-draft (this file), authored after Step 12 + CI + docs/deploy runbook (`ae47dd7`…`74c455e`).
