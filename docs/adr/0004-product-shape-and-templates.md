# ADR-0004 — Product shape, templates and anti-scope

- **Status:** Proposed (gate: ADR-0005 pilot)
- **Date:** 2026-12-09

## Context

An academic portfolio SaaS wins on identity and trust, not on feature count. Every S-tier adjacent product (read.cv, Personal.xyz, Notion personal sites) pairs a **narrow opinion** with an **elevated default aesthetic**. Our unfair advantage is already in-tree: the Maia design system, verified-facts seed philosophy, published-only SEO surfaces, and a working single-tenant implementation.

## Decision

### 1. Tenancy exposure: subdomains + custom domains (never path-based)

- `<slug>.<product-domain>` provisioned at signup (DNS: wildcard `*.<product-domain>` → Vercel).
- **Custom domain** = first-class Pro feature: tenant adds `www.example.com` or bare domain in Settings → CNAME + TXT verification via Vercel Domains API → automatic HTTPS; `custom_domain` row on tenant; middleware host resolution (ADR-0001); canonical/OG/sitemap/robots all derive from `NEXT_PUBLIC_SITE_URL`-equivalent per-tenant `site_url` (already the shape of `seo.ts` — generalize, don't rewrite).
- Fallback behavior: unverified/pending domain serves the subdomain with a friendly "connecting…" banner in admin only (never on the public site).
- Email: each site shows owner's verified contact links only — **no** per-tenant email hosting, no contact-form mailboxing in v1 (anti-scope §4).

### 2. Templates = theme tokens over the Maia base, not forked code

- Launch set (3): **Maia Emerald** (current), **Slate Minimal** (desaturated neutrals, single accent), **Warm Serif** (Fraunces/Spectral headings via `@fontsource`, same layout grid). Each = a token override file (`theme.slate.css`, `theme.serif.css`) selected by Settings; no per-tenant component forks, ever.
- RTL stays first-class (logical properties everywhere — already true).
- Dark mode stays non-negotiable in every theme.
- Preview iframe in Settings before apply (server-rendered `/preview?theme=…` behind auth) — this is the one genuinely new UI surface; keep it dumb.

### 3. The five-minute onboarding (the only funnel that matters)

1. Signup (name, email, password) → 2. workspace slug suggestion (from name, editable) → 3. Role/institution/tagline (defaults from nothing — inputs only, no scraping/fetching) → 4. Pick theme → 5. Site live at subdomain with the seeded **verified empty states** (explicit "not published yet" copy) and a guided checklist in admin: Portrait → Publications (or **Import from ORCID** — free public API, auto-fills verified DOI titles/venues; never invents what ORCID lacks) → One writing → Custom domain (Pro).

- Success = tenant publishes one real artifact in week 1 (measured; the metric the whole business rides on).

### 4. Anti-scope (explicit non-features for v1)

- No comments, likes, reactions, view counts displayed publicly, follower graphs, or "academic Twitter".
- No newsletter system; RSS only.
- No AI-generated content; ORCID import only reproduces _published_ records with DOIs.
- No multi-user/RBAC per tenant (Institution tier = license count + shared theme, not more roles).
- No themes marketplace, no CSS injection, no drag-and-drop builder (a form is the editor — it always was).
- No analytics beyond privacy-respecting aggregates (page views per article, referrer-less counts), opt-in.
- No mobile app; the web is the product.
- No sales team; self-serve + MoR checkout only, institution deals via direct founder email.

### 5. Product naming & positioning (inputs, not decisions)

Working names to evaluate: **Scholarium**, **Tenure**, **Seminary**, **Prooffolio**, **CV Maia** — avoid "portfolio" alone (SEO desert) and anything implying fake metrics. Tagline hypothesis: _"A portfolio your publications deserve — verified, current, yours."_ Owner call, not engineer's.

### 6. Domain & infra

- Product domain: short, pronounceable, `.com` preferred (`get<name>.com` if bare is taken — normal for startups).
- One Vercel project (Next.js monorepo as-is) serves all tenants; one Neon project; one R2 bucket with tenant prefixes; wildcard DNS at the product registrar; `www` + apex redirect policy documented in README at launch.

## Consequences

**Positive:** tiny support surface, enormous perceived polish; templates compound the SEO asset (every tenant site is an indexable, structured research identity); anti-scope protects the $0→first-revenue runway.

**Negative:** opinionated = alienates "I want my own fonts" users — accepted; custom domains add DNS-support burden — mitigated by a self-serve verification wizard + provider-agnostic docs.

**Neutral:** branding removal is the Pro lever (peer-pressure pricing done with taste).

## Verification plan

- Onboarding stopwatch test: stranger clicks link → published site < 5 min (n=5 pilots in ADR-0005).
- Theme token diff review: zero layout forks; every theme passes axe + 0px overflow + Lighthouse ≥ 95.
- ORCID import fixture tests: handles missing DOIs, retracted-flagged works, duplicate merge by DOI.
