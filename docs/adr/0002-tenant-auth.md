# ADR-0002 — Auth for tenants

- **Status:** Proposed (gate: ADR-0005 pilot)
- **Date:** 2026-12-09

## Context

Current auth (`packages/services/src/auth/*`): argon2id password hashing (with `needsPasswordRehash` upgrade path), single seeded admin, SHA-256-hashed session tokens in `sessions` (`rotated_from_id`, `idle_expires_at` 12h, `expires_at` 7d, 6h rotation), fail-closed Upstash rate limit (5/15min per `ip:sha256(email)`), login via Server Action, `proxy.ts` cookie-presence guard + `requireAdminOrRedirect()` server-side.

SaaS needs: self-service signup or invite, password reset, optional SSO, per-tenant data isolation, and a second-factor option — without a vendor bill scaling per user before revenue exists.

## Options considered

1. **Extend the existing service (chosen)** — add tenant scoping + the missing flows
   - Signup: tenant signup creates `tenants` row + `admins` row + session in one transaction; email verification before first publish (magic-link style token, hashed at rest).
   - Invite: single-admin per tenant for v1 (invites are re-sends of the same credential set, not multi-user) — multi-user RBAC deferred to post-PMF.
   - Password reset: 30-minute single-use token, SHA-256-hashed, emailed via Resend (VERIFY current free tier), always the same response (no account enumeration), full argon2id rehash on set.
   - Google OAuth fast-follow behind `AUTH_GOOGLE_*` envs (arctic or hand-rolled OIDC — prefer `arctic`, tiny audit surface) — ship only when pilot asks.
   - TOTP 2FA optional per admin (ADR-0005 decision carried over).
   - Pros: zero per-user cost, zero vendor lock-in, sessions already hardened, mystery-box-free security posture (defensible in enterprise questionnaires).
   - Cons: we own email deliverability (Resend/DNS/SPF/DKIM), we own reset abuse (rate limits + token hygiene), OAuth adds surface we must maintain.
2. **Clerk** — fastest to market; organizations/multi-tenant built-in; generous free tier; but MAU-based pricing cliffs later, vendor lock-in on the one thing (identity) we most need to control, and external redirect UX hurts "first-party product" feel.
3. **Better Auth / Auth.js** — self-hosted libraries; Better Auth is modern and batteries-included (orgs, 2FA); but adds a framework layer on top of an already-working service and two sources of truth for sessions; revisit if scope grows.
4. **Supabase/Firebase Auth** — couples the product to a platform we don't otherwise use.

## Decision

**Extend the existing service.** Concretely:

- `admins` gains `tenant_id`; `sessions` gains `tenant_id` (lookup = `token_hash` globally unique + tenant match, never client-supplied tenant).
- New flows, all through the same Server Action + rate-limit + audit patterns:
  1. `signupTenant({ name, slug, email, password, institution })` → creates tenant in `trial` status, unverified admin, sends verification email.
  2. `verifyEmail(token)` → marks admin verified; tenant becomes `active`.
  3. `requestPasswordReset(email)` / `resetPassword(token, newPassword)` → constant-response, fail-closed limit, invalidates all existing sessions on reset (rotation already exists; hard-revoke on reset).
  4. `requestEmailChange` — out of scope v1.
- Verification/reset tokens: 256-bit random, SHA-256 at rest, single-use (`consumed_at`), 30-min TTL, table `auth_tokens(kind, token_hash, admin_id, expires_at, consumed_at)` — audit rows for issue/consume/fail events.
- Tenant context derived from the session; `requireAdmin` becomes `requireTenantAdmin` returning `{ actor, tenantId }`; every service signature takes `tenantId` first-class.
- Email: Resend (verified 2026-12-09: **free tier = 3,000 transactional emails/month + 1 custom domain**, no card required — sufficient for verify/reset volume in v1; Pro at ~$20/mo adds 50k/mo + multiple domains when needed) behind a `mailer` port with dev console transport; templates = plain text + minimal HTML, no images, deliverability first (SPF/DKIM/DMARC for the sending domain). All auth writes are single-statement transactions — compatible with Neon's pooled connection (no session state, no advisory locks in auth paths).
- **Enumeration posture:** identical responses & timing floors for unknown emails/tenants (login already verifies against a dummy hash — extend the same discipline to reset/signup).
- **Abuse controls:** per-IP and per-email sliding-window limits on signup/reset (5/hr), global signup circuit breaker (e.g. 100 signups/day default) to blunt drive-by abuse; captcha (Turnstile) only if/when abuse appears — not preemptively.

## Consequences

**Positive:** one auth codebase to audit; no surprise invoices; security model stays explainable in one page; the "self-hosted, privacy-respecting academic identity" story is coherent with the product's ethics.

**Negative:** we inherit deliverability and token-store maintenance; SSO/SCIM for institutions (the real enterprise ask) is future work with Clerk/WorkOS as the fallback offer, not a v1 commitment.

**Neutral:** `/login` becomes tenant-aware copy-wise ("Sign in — <workspace name>"); middleware still guards `/admin/*` only — public tenant sites remain fully public.

## Verification plan

- Unit: token hash/expiry/single-use, dummy-hash timing, rate-limit keying by tenant.
- Contract: signup → verify → login → reset → old session invalidated.
- E2E: full auth lifecycle per tenant; cross-tenant session token rejected.
- Rollback: feature-flag signup via env (`SIGNUP_ENABLED=false`) to close the door without a deploy.
