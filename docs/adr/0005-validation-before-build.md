# ADR-0005 — Validation before build (the pilot gate)

- **Status:** Proposed
- **Date:** 2026-12-09
- **Rank:** highest — supersedes the urgency of ADR-0001..0004

## Context

The temptation after Perfection v1 is to start the multi-tenant build immediately. That is how solo founders ship 6 months of zero-user software. The honest sequencing — used by every durable prosumer product — is: **ship the single-tenant flagship → put it in front of 5 real academics → listen → then decide.** This ADR records the gate so future-us can't quietly skip it.

## The pilot

**Participants:** 3–5 academics from Dr. Shaikh's network (AIKTC colleagues, dengue/ML collaborators, conference contacts) — ideally "not friends, not internet strangers": real stakes, real opinions.

**Asset:** 3–5 hardened manual copies of this repository — one deploy each (own Vercel project or same project with per-deploy overrides _only_ to prove the model works; ADR-0001 is the real fix later), each seeded with the pilot's **verified** data (owner and pilot co-review before anything goes public — same rule 1 as the flagship).

**Timeline:** 60 days. Owner does onboarding calls personally (30 min each). No docs first — watch them struggle, THEN write; support load is product research.

**Data captured (manually, in a spreadsheet; no creepy tracking):**

- Time-to-first-publish (target < 30 min with help; < 5 min after onboarding edits ship)
- Which sections they fill, which they abandon
- "What would you pay?" asked plainly at day 30 (not day 1)
- Exact verbatim pain quotes — these become the landing page, not adjectives
- Willingness to pay / 100 (Van Westendorp-lite)
- Churn signals: site live after 60 days? login in last 14 days?
- Support burden per pilot (minutes/week) — must trend down or productize

## Go / no-go gates (all four required before ADR-0001 implementation starts)

1. **Usage:** ≥ 3 of 5 pilots have a live site they've shown to someone unprompted.
2. **Value:** ≥ 3 can name one concrete thing (a talk, a grant review, a student recruiting pitch, a promotion dossier) the site helped with — or the closest honest equivalent.
3. **Money:** ≥ 3 state a plausible price they would pay personally (even if discounted), or ≥ 1 institution asks about licensing.
4. **Feasibility:** support ≤ 30 min/pilot/week after week 2 (above that, we don't scale — fix onboarding first).

## Anti-gates (kill or pivot signals)

- Pilots "set and forget" but never publish → product is a brochure, not a workflow; pivot to "annual review generator / promotion dossier tool" positioning or stop.
- Everyone wants the same 3 bespoke features (e.g., CV PDF export, grant tracker) → build those, not multi-tenancy.
- Zero paid intent after genuine beta → the answer may be "free for all academics, monetize institutions later" — record it and re-plan, don't brute-force subscriptions.
- Support burden stays > 1h/pilot/week → onboarding/docs rewrite before any scale-out.

## What the pilot explicitly does NOT require

- No billing code (ADR-0003), no tenant model (ADR-0001), no signup flow (ADR-0002), no themes (ADR-0004). Manual deployment proves value; code proves nothing until value is proven.
- No ORCID Public API calls anywhere in the pilot or the product (terms prohibit use in revenue-generating products without ORCID membership); publication import, when added, uses CC0 OpenAlex — or stays manual.
- No marketing site beyond a private one-pager with the flagship screenshot + pilot testimonials (if any).

## Consequences

**Positive:** kills the #1 solo-founder failure mode; the ADRs get validated by evidence, not enthusiasm; every pilot site improves the flagship via feedback (two birds); the owner's reputation grows today, not in Q3.

**Negative:** feels slower; it is the fastest real path. Manual deployments are toil — capped at 5, then automate.

**Neutral:** the pilot costs domain + Vercel time, not new architecture.

## References

- `docs/perfection.md` §5 Phase 0 and §8 risks
- ADR-0001..0004 (all blocked behind this gate)
- YC's "do things that don't scale" — applied, not quoted
