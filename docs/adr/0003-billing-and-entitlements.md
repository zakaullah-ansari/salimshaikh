# ADR-0003 — Billing and entitlements

- **Status:** Proposed (gate: ADR-0005 pilot) — **revised 2026-12-09 after live web verification**
- **Date:** 2026-12-09
- **Constraint:** solo founder, India-based, no finance team, global customers
- **Verified 2026-12-09** against vendor documentation and secondary trackers (see References): **Lemon Squeezy is shutting down** (sign-ups closed 2026-11-16; all processing ends 2027-03-31), **Stripe Managed Payments (MoR) is unavailable to Indian businesses** (37 countries; India excluded), **Stripe India remains invite-only** (registered Indian businesses; INR payouts), **Paddle accepts Indian sellers** (not on its unsupported list; 5% + 50¢ all-in; UPI + UPI Autopay for INR buyers).

## Context

The product needs money to be a business, not a hobby — but billing is a minefield for a solo founder: tax registration(s), invoicing, global VAT/GST, failed payments, refunds, disputes. The current codebase has zero billing concepts; `tenants.plan` (ADR-0001) is the only hook.

## Options considered

1. **Paddle — Merchant of Record (chosen for v1)** — verified 2026-12-09
   - Seller of record: collects payment, computes and remits global sales tax/VAT/GST, issues invoices, handles chargebacks. Fee: **5% + 50¢ per transaction, all-in** (payments, tax, fraud, refunds, chargebacks, PayPal, retention tooling, 24/7 buyer support; no add-ons). Prices under $10 need a sales conversation for custom pricing — so plan floor ≈ $9.
   - **India sellers are supported** (India is not on Paddle's unsupported-countries list). Verification: business registration document + 25%+ ownership breakdown; individuals/sole traders skip that step; identity check may apply. **Business review: live HTTPS site with Terms, Refund policy and Privacy policy before approval** — billing launch depends on Perfection v1 Phase 4 legal pages shipping first.
   - **Indian buyers pay in INR, including UPI and UPI Autopay** (since 2026-06-17) — no Indian UPI merchant account needed; multi-PSP routing and smart retries target the soft-decline problem common on Indian cards.
   - **Payouts:** monthly (by the 15th), ≥ **$100** threshold (raisable), 13 payout currencies — **INR is not one of them**; expect USD payouts; up to **1.5%** conversion-margin reserve when balance currency ≠ payout currency; possibly ~$15 SWIFT wire fee; Indian bank converts on receipt. Accept this margin as the price of not filing taxes in 200 jurisdictions.
   - Pros: zero tax registration globally; chargebacks absorbed; buyer support covered; no Stripe invite lottery; India-friendly on both sides (seller + INR buyers).
   - Cons: 5% + 50¢ headline (the real price of compliance-as-a-service); monthly payout lag; USD payout friction for INR banking; domain review gate.
2. **Stripe Managed Payments (Stripe's MoR)** — **REJECTED for this product: 37 countries only (US, Canada, 31 European countries, Australia, Hong Kong, Japan, Singapore); India is explicitly excluded.**
3. **Stripe India (direct, invite-only)** — viable only after invite
   - Invite-only for new India accounts ("a select number of businesses, with a focus on international expansion"); requires a **registered Indian business** (sole proprietorship / LLP / company — not an individual); INR payouts; 2% domestic Visa/MC (debit capped 0.4%/₹200), **3% international cards** (3.5% Amex; 4.3% non-INR presentment + 2% conversion); exports opt-in + one RBI purpose code (services: IEC optional unless Amex/FTP); 3D-Secure mandatory on international cards; ₹1,000 dispute fee; Google/Apple Pay unavailable to India accounts; India supported by Stripe's cross-border authorization and its exports rails require per-charge customer name/address data.
   - Pros: lower fees than Paddle; INR settlement; 135+ presentment currencies; best-in-class API/Dashboard.
   - Cons: invite-only gate outside our control; compliance burden (RBI purpose code, exports declaration); **no MoR — global tax/VAT/GST filing stays ours**; Stripe Tax does not remove registration duties worldwide.
4. **Razorpay (India-first)** — viable for INR-first customers
   - Self-serve for Indian businesses; 2% domestic, 2.15% corporate cards, **up to 3%** international cards + 18% GST on the fee; international settlement via cross-border (PA-CB) authorization, INR settlements; UPI / netbanking / wallets / cards; Apple Pay on international cards (2025–26 rollout).
   - Pros: UPI-native checkout (highest conversion on Indian price points), INR settlement, no invite.
   - Cons: international buyers see lower acceptance; no MoR (global tax is ours); GST on fee; weaker for a US/EU-majority audience.
5. **Lemon Squeezy** — **REJECTED: shutting down.** Sign-ups closed 2026-11-16; all processing (including subscription renewals) ends 2027-03-31 with no extensions; PayPal subscribers cannot migrate anywhere. Do not onboard onto a dying platform.
6. **Dual-track (Paddle global + Razorpay India)** — **not for day one**; revisit only when India INR revenue share justifies two webhook surfaces (trigger below).

## Decision

**v1: Paddle (Merchant of Record), single checkout, webhooks to a `subscriptions` table.** Revisit direct Stripe India (after invite) or Razorpay (INR-first demand) only at the triggers below; never dual-track from day one. If Paddle rejects the domain review or its payout terms turn adverse, the fallback is **Razorpay-primary with USD invoices handled manually** — explicitly not Lemon Squeezy and not Stripe.

**Price hypothesis (to validate with the pilot; grounded in provider fee math):**

| Plan                     | Price (hypothesis)                                                                                                           | Includes                                                                                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scholar Free**         | $0                                                                                                                           | 1 workspace, 1 subdomain (`name.<product>.com`), default Maia theme, published sections, "Powered by" footer link, sitemap/robots/OG/RSS included                      |
| **Scholar Pro**          | **$9/mo (USD); ₹799–999/mo (INR presentment)** — floor is Paddle's 5% + 50¢: at $9 the fee is ≈10.5%; at $5 it would be ≈15% | Custom domain, all 3+ launch themes, remove branding, OpenAlex publication import (CC0), ORCID iD badge, per-article OG, per-tenant analytics opt-in, priority support |
| **Scholar Pro (annual)** | $90/yr (≈ 2 months free)                                                                                                     | Same as Pro; improves cash-flow timing against Paddle's monthly payout lag                                                                                             |
| **Institution**          | custom (per faculty/seat)                                                                                                    | v1 stays single-admin-per-tenant; institution = volume license + shared branding theme + SLA; sales-negotiated with founder on email, never self-serve                 |

Academic discount: 50% off Pro with a verified `.ac.*` / `.edu` / `.ac.in` email — manual coupon codes initially, automated verification later. **Never** paywall content that already exists in the wild or this repository's baseline.

**Entitlements (code-level, no flag service at <100 tenants):**

```ts
// packages/schemas (or services/entitlements.ts)
export const PLAN_FEATURES = {
  free: ["subdomain", "theme:maia", "sitemap", "robots", "og:default", "rss", "branding"],
  pro:  ["custom_domain", "theme:*", "branding:none", "openalex_import", "doi_linking",
         "analytics:privacy", "rss", "og:article", "support:priority"],
} as const
export function hasFeature(plan: TenantPlan, feature: Feature) { … }
```

- Checkout is the Paddle-hosted page (no card data touches us); webhooks `subscription_created|updated|cancelled|payment_failed` → `tenants.plan`/`subscriptions(provider, provider_subscription_id, status, current_period_end)` update + audit row + tenant cache-tag bump.
- **Dunning:** Paddle retries and recovers; on final failure the tenant downgrades to free — the site stays live at its subdomain **without** the custom domain (domain parks gracefully), data is never deleted, export always possible.
- **Grandfathering:** pilot users keep free-forever Pro features as a thank-you, recorded in their tenant row.
- **Tax/invoicing:** entirely Paddle's responsibility; we store only provider metadata, never PAN/GSTIN; buyer-facing invoices come from Paddle (`PADDLE.NET* Name`).

## Consequences

**Positive:** first revenue without tax anxiety anywhere; cancel/refund/dunning flows are one dashboard; no PCI scope; upgrades = one boolean on the tenant row; INR buyers get UPI Autopay conversion.

**Negative:** 5% + 50¢ is built into every price — price floor ≈ $9; monthly USD payouts with possible ~1.5% conversion-margin reserve + bank FX for INR banking, received by the 15th after the cycle; payout lag means early revenue trickles; domain review — **no Terms/Refund/Privacy, no billing**, so Perfection v1 Phase 4 is a hard prerequisite; MoR outage blocks new sales (existing sites unaffected — entitlement checks read local plan rows, never live APIs); Paddle ToS re-review annually.

**Neutral:** plan gating is enforced in UI + server actions (never client-only); admin Settings shows "Plan: Pro (renews 2026-07-12)"; switching providers later = re-import subscriptions via Paddle export/import — lossy for PayPal subscribers, plan migrations carefully.

## Verification plan

- Webhook contract tests (signature verification, idempotent replay, unknown events tolerated, plan flips idempotently).
- Entitlement matrix unit tests (every feature × every plan).
- Sandbox purchase → plan flips → feature unlocks → cancel → downgrade → site still live.
- Never gate on provider availability at request time (cache plan in the tenant loader; refresh via webhook + TTL).
- Pre-launch: Paddle domain review passed on the **production** site (Terms + Refund + Privacy live) — verify before writing webhook code, not after.

## Triggers to revisit

- Stripe grants India invite AND direct fees + owned tax filings beat Paddle's 5% + 50¢ at current MRR → evaluate migration (VERIFY card-token import during onboarding; PayPal subscribers will need re-subscription).
- ≥ 60% of paying tenants are India-based on INR plans → evaluate Razorpay-primary (let UPI Autopay conversion data decide, not preference).
- Institution pilots demanding invoicing/net-30 or PO procurement → manual invoices + `custom` plan rows outside Paddle.
- Paddle domain review fails or payout terms turn adverse → fall back to Razorpay-primary launch.
- Indian regulation change affecting cross-border SaaS exports (GST LUT / OIDAR rules / FEMA purpose-code guidance) → CA sign-off before changing rails.

## References (verified 2026-12-09; re-verify before build)

- Paddle — India support, UPI/UPI Autopay for INR buyers, 200+ markets, 5% + 50¢ all-in: [paddle.com/blog/payments-in-india](https://www.paddle.com/blog/payments-in-india), [Paddle vs Lemon Squeezy (India named supported)](https://www.paddle.com/compare/lemon-squeezy)
- Paddle supported countries & payouts (INR not a payout currency; $100 minimum; monthly by the 15th; ≤1.5% margin reserve): [tagada.io/processors/paddle/supported-countries](https://www.tagada.io/processors/paddle/supported-countries), [lilachbullock.com/paddle-in-india](https://www.lilachbullock.com/paddle-in-india/)
- Lemon Squeezy shutdown timeline: [tagada.io/processors/lemon-squeezy/fees](https://www.tagada.io/processors/lemon-squeezy/fees), [creem.io/blog/lemon-squeezy](https://www.creem.io/blog/lemon-squeezy), [tiun.io/blog/best-merchant-of-record-saas](https://tiun.io/blog/best-merchant-of-record-saas)
- Stripe Managed Payments scope (37 countries; India excluded): [tiun.io](https://tiun.io/blog/best-merchant-of-record-saas), [indiecity.com comparison](https://indiecity.com/stories/paddle-vs-stripe-indie-saas)
- Stripe India invite-only + requirements: [support.stripe.com](https://support.stripe.com/questions/accepting-international-payments-from-stripe-accounts-in-india), [docs.stripe.com/india-accept-international-payments](https://docs.stripe.com/india-accept-international-payments)
- Razorpay fees & cross-border status: [codingclave.com/blog/razorpay-vs-stripe-vs-payu-vs-cashfree-2026](https://codingclave.com/blog/razorpay-vs-stripe-vs-payu-vs-cashfree-2026), [growwwtech.com PA-CB list](https://growwwtech.com/blog/best-international-payment-gateways-for-indian-businesses-in-2026-cross-border-edition)
- Fees and availability change; this document is a dated snapshot, not a contract. Confirm live pricing and India eligibility with Paddle sales before writing any billing code.
