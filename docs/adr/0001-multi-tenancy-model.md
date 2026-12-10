# ADR-0001 — Multi-tenancy model

- **Status:** Proposed (gate: ADR-0005 pilot)
- **Date:** 2026-12-09
- **Drivers:** data isolation, operational simplicity at <100 tenants, migration size, Neon/Vercel economics, reuse of the current hardened codebase

## Context

The current schema (16 models in `packages/db/prisma/schema.prisma`, snake_case, `@@map`, soft-delete, composite public-list indexes, append-only audit triggers) is single-tenant: `Profile`/`Settings` are singletons (`key = 'default'`), slugs are globally unique, media keys are globally unique, sessions/audit rows reference the single seeded admin.

We need N academics to run isolated portfolios on one deployment with one codebase, without a rewrite.

## Options considered

1. **Shared database, shared schema, `tenant_id` everywhere** (chosen)
   - Pros: one migration set, one connection pool, one backup/restore, trivial cross-tenant analytics for ops (never exposed to tenants), Vercel/Neon single-project economics, `unstable_cache` tags get a `tenant:` prefix without new infrastructure.
   - Cons: a missing `tenant_id` filter is a cross-tenant data leak; unique constraints must become compound (`(tenant_id, slug)`); per-tenant DDL (none expected) impossible.
2. **Schema-per-tenant (`tenant_a.articles`, …)**
   - Pros: strong isolation at the DB level; per-tenant restore.
   - Cons: Prisma cannot model dynamic schemas cleanly; every migration runs N times; N connection pools; operational blast radius grows linearly; preview-per-PR story breaks down.
3. **Database-per-tenant (Neon DB/branch per tenant)**
   - Pros: strongest isolation; per-tenant PITR.
   - Cons: N× migrations and N× monitoring; connection storm on Vercel; Neon branch limits; ops cost scales linearly and fails open (a stuck tenant blocks nothing, but a stuck _deploy_ hurts everyone).
4. **Instance-per-tenant (one Vercel project + one DB per customer)**
   - Pros: zero shared fate; simple mental model; this repo is literally the template.
   - Cons: manual provisioning; patching N instances; no fleet analytics; does not compound; reserved for a future "dedicated" enterprise tier, not the product.

## Decision

**Option 1: shared-schema, row-level tenancy, defense in depth.**

- New model `Tenant` (`id`, `slug`, `name`, `plan`, `status`, `custom_domain`, `theme`, `created_at`) and reuse of existing admin/session tables extended with `tenant_id`.
- **Every** content/auth/audit/media table gains `tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE` (or `RESTRICT` for audit — audit rows are append-only and must survive tenant deletion only under an explicit legal retention policy; decide at implementation).
- Singleton `key='default'` constraints become `UNIQUE(tenant_id, key)`. Slug uniques become `UNIQUE(tenant_id, type, slug)`-style compounds matching current indexes.
- Composite public-list indexes are rebuilt as `(tenant_id, deleted_at, status, order)` first-position tenant, mirroring today's indexes.
- **Enforcement:** all service/action functions resolve tenant from the authenticated actor (never from client input); a Prisma Client extension asserts `tenantId` is present in every where-clause for tenant-scoped models; CI contract tests attempt cross-tenant reads/writes and must fail. Static-analysis deny-list for direct `prisma.<model>.findMany` outside the services layer.
- **Optional later hardening:** Postgres RLS with `USING (tenant_id = current_setting('app.tenant_id')::uuid)` policies on the same tables. **Do not schedule this casually:** Neon's pooled endpoint (PgBouncer, transaction mode) does not support session-level `SET` (it is on Neon's unsupported list: `SET`/`RESET`, `LISTEN/NOTIFY`, SQL-level `PREPARE`), and advisory locks cannot span pooled transactions (our seed/migrations already run on the **direct** URL — keep it that way). RLS would therefore require `SET LOCAL` inside every `$transaction` and explicit verification that it survives transaction pooling; only then does it become the enterprise escape hatch. v1 ships without it: app-level guard + contract tests, with RLS as a documented design, not a running mechanism.
- **Neon free-tier cliff (verified 2026-12-09):** exceeding free compute/transfer limits **suspends compute until the next billing month** — the site goes down, not slows down. Production SaaS should run **Neon Launch** from day one of paying users (usage-based, no monthly minimum, ~$0.106/CU-hour, 7-day history window) instead of gambling on Free.
- **Vercel for Platforms (verified 2026-12-09):** wildcard domains are supported on **all plans** (one wildcard certificate covers first-level subdomains; requires Vercel nameservers or delegated cert validation). Custom domains via the Vercel SDK/REST API: `projectsAddProjectDomain`, TXT/config verification (`domainsGetDomainConfig`, wait for `misconfigured: false`), automatic Let's Encrypt certs. Limits: **Hobby ≤ 50 custom domains per project**; Pro unlimited (soft limit 100k). Domain ops: 100 adds / 50 verifies per hour per team. **If tenants can publish content on our subdomains, submit the apex to the Public Suffix List** so browsers isolate cookies per tenant; delete or overwrite inbound `x-tenant-*` client headers in middleware; resolution is **host-only** — the pilot confirmed this is the official guidance.
- **Cache:** every public loader key becomes `[tenant, PUBLIC_CACHE_VERSION, …]` with tags `tenant:<id>:*` + existing module tags; `updateTag` calls are tenant-scoped; `PUBLIC_CACHE_VERSION` bump per tenant on theme/profile change stays under the 300s ISR net.
- **Resolution per request:** middleware maps `Host` → tenant slug (edge config for <50 tenants; KV/DB lookup cached 60s beyond that) and stamps `x-tenant` header consumed by Server Components. Custom domains are CNAME → Vercel + verified via Vercel Domains API (pattern already proven by the single-tenant deploy; extend with a domains table mapping `domain → tenant_id`).
- **Media:** keys move under `t/<tenant_id>/<uuid>.<ext>`; bucket keeps public-read by key only (no listing); R2 CORS stays admin-origin-scoped; deletion rule unchanged (verify zero references across tenant).
- **Export/delete (GDPR):** admin Settings gains "Export my data" (JSON + media archive) and "Delete my workspace" (soft-delete tenant, 30-day grace, hard-delete job + object cleanup). Audit rows retained per retention policy with tenant reference intact.
- **Migration of the existing deployment:** create tenant `salim-shaikh`; backfill `tenant_id` on all existing rows in one transaction; flip NOT NULL; rebuild indexes concurrently; deploy; smoke. Seeded baseline content remains private to that tenant.

## Consequences

**Positive:** one deploy, one migration story, one backup; reuse of everything built (CRUD framework, audit, R2 pipeline, cache invalidation, E2E harness); per-tenant customization via theme tokens only — no forks.

**Negative / risks:** cross-tenant leak via a missed filter — mitigated by the extension + contract tests + optional RLS; noisier noisy-neighbor on the shared DB — mitigated by Neon autoscaling + per-tenant media offloading; bespoke per-academic features are impossible — accepted: the product is opinionated.

**Neutral:** `audit_logs` and `sessions` gain `tenant_id`; the single-tenant admin UI copy becomes tenant-aware ("Sign in to your workspace").

## Verification plan (post-implementation)

- Fuzz test: random tenant-scoped model reads with wrong tenant → zero rows.
- E2E: two seeded tenants, concurrent publish/draft isolation, sitemap/feed/OG per host.
- Pen-pass on host-header spoofing (`x-tenant` injection from client headers is ignored; resolution is host-only).
