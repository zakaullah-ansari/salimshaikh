# ADR-0003 — Billing and entitlements

- **Status:** Proposed (gate: ADR-0005 pilot)
- **Date:** 2026-12-09
- **Constraint:** solo founder, India-based, no finance team, global customers

## Context

The product needs money to be a business, not a hobby — but billing is a minefield for a solo founder: tax registration(s), invoicing, global VAT/GST, failed payments, refunds, disputes. The current codebase has zero billing concepts; `tenants.plan` (ADR-0001) is the only hook.

## Options considered

1. **Merchant of Record (Lemon Squeezy or Paddle) (chosen for v1)**
   - They are the seller of record: they collect payment, compute and remit global sales tax/VAT/GST, and handle chargebacks; you receive payouts minus fees (VERIFY current rates; historically ~5% + per-transaction fee for LS, ~5% for Paddle).
   - Pros: no tax registration in 50 jurisdictions; built-in subscriptions, proration, dunning/recovery, customer portal, license keys, affiliate-ready; Indian founders can onboard with just a payout account; fastest path to first revenue.
   - Cons: highest headline fee; less control over checkout UX; payout cadence; support burden still ours.
2. **Stripe directly (Checkout + Billing + Customer Portal)**
   - Pros: best product, lowest fee off-India, first-class APIs, best docs.
   - Cons: tax is on us (Stripe Tax helps but needs registrations — India GST for export of services is feasible, worldwide thresholds are not); India onboarding/INR nuances for Indian businesses (VERIFY current invite status and settlement terms for India entities).
3. **Razorpay (India-first)**
   - Pros: UPI + cards + netbanking, INR settlement, GST invoicing, Indian customers' trust.
   - Cons: international card acceptance/FX settlement weaker; global MoR problem unsolved for non-India customers.
4. **Dual-track (Razorpay India + Stripe intl)** — do not start here; double the webhooks, double the edges, double the failure modes.

## Decision

**v1: Merchant of Record (Lemon Squeezy first; Paddle equivalent substitute — pick one, never both).** Revisit direct Stripe/Razorpay at ₹X revenue or when a feature MoR cannot do becomes blocking (define the trigger in the pilot retrospective).

**Price hypothesis (to validate with pilot, do not hard-code psychology):**

| Plan             | Price (hypothesis)                                      | Includes                                                                                                                                                           |
| ---------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Scholar Free** | $0                                                      | 1 workspace, 1 subdomain (`name.<product>.com`), default Maia theme, published sections, "Powered by" footer link, sitemap/robots/OG included                      |
| **Scholar Pro**  | ~$6–10/mo or ₹499–799/mo (USD display, charged via MoR) | Custom domain, all 3+ launch themes, remove branding, ORCID/DOI auto-population, RSS, per-tenant analytics opt-in, priority support                                |
| **Institution**  | custom (per faculty/seat)                               | Multi-profile management? No — keep v1 single-admin-per-tenant; institution = volume license with shared branding theme + SLA. Sales-negotiated, never self-serve. |

Academic discount: 50% off Pro with verified `.ac.*` / `.edu` / `.ac.in` email or a `.orcid.org` with employment listed — manual coupon codes at first, automated later. **Never** paywall content that already exists in the wild or this repo's baseline.

**Entitlements (code-level, no flag service at <100 tenants):**

```ts
// packages/schemas (or services/entitlements.ts)
export const PLAN_FEATURES = {
  free: ["subdomain", "theme:maia", "sitemap", "robots", "og:default", "rss", "branding"],
  pro:  ["custom_domain", "theme:*", "branding:none", "orcid_import", "doi_linking",
         "analytics:privacy", "rss", "og:article", "support:priority"],
} as const
export function hasFeature(plan: TenantPlan, feature: Feature) { … }
```

- Checkout is the MoR-hosted page (no card data touches us); webhook `subscription_created|updated|cancelled|payment_failed` → `tenants.plan`/`subscriptions(provider, provider_subscription_id, status, current_period_end)` update + audit row + cache tag bump.
- **Dunning:** MoR retries; on final failure tenant downgrades to free (site stays live at subdomain **without** custom domain — custom domain parks gracefully; data never deleted; export always possible).
- **Grandfathering:** pilot users keep free-forever Pro features as a thank-you; recorded in their tenant row.
- **VAT/GST/invoicing:** entirely provider's responsibility; we store only provider metadata, never PAN/GSTIN.

## Consequences

**Positive:** first revenue without tax anxiety; cancel/refund flows are one dashboard; no PCI scope (MoR hosted checkout); upgrades = one boolean on tenant row.

**Negative:** ~5% margin tax; MoR outage = new signups blocked (existing sites unaffected — entitlement checks are local booleans, not live API calls); MoR ToS can change — re-review annually.

**Neutral:** plan gating is enforced in UI + server actions (never client-only); admin sees "Plan: Pro (renewal 2026-07-12)" in Settings.

## Verification plan

- Webhook contract tests (signature verification, idempotent replay, unknown event tolerated).
- Entitlement matrix unit tests (every feature × every plan).
- Sandbox purchase → plan flips → feature unlocks → cancel → downgrade → site still live.
- Never gate on provider availability at request time (cache plan in tenant loader; refresh via webhook + TTL).

## Triggers to revisit

- MoR fee > direct-tax filing cost at current MRR → move to Stripe (+Stripe Tax) or Razorpay(India)/Stripe(intl) split.
- Institution pilots demanding invoicing/net-30 → manual invoices outside MoR, custom plan rows.
- India-heavy user base with UPI demand → evaluate Razorpay as primary checkout.
