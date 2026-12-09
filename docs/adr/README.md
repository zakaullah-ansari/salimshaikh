# Architecture Decision Records

Decisions that shape the product beyond a single commit. Format: lightweight Nygard — Status, Context, Decision, Alternatives, Consequences, References. Facts that drift (vendor pricing, availability) are marked **VERIFY** and must be re-checked before execution.

These records capture the **SaaS bridge** from the current single-tenant portfolio to a multi-tenant academic-portfolio platform (see `docs/perfection.md`, Phase 5). They are **proposed, not approved**: the pilot (ADR-0005) gates implementation of all of them. Revisit and mark Accepted/Rejected after the pilot interviews.

| #                                           | Decision                                                                             | Status   |
| ------------------------------------------- | ------------------------------------------------------------------------------------ | -------- |
| [0001](0001-multi-tenancy-model.md)         | Shared-schema multi-tenancy with `tenant_id` on every table                          | Proposed |
| [0002](0002-tenant-auth.md)                 | Tenancy-aware credentials auth on the existing session service; OAuth as fast-follow | Proposed |
| [0003](0003-billing-and-entitlements.md)    | Paddle (MoR) + code-level entitlements; LS/Stripe MoR rejected for India             | Proposed |
| [0004](0004-product-shape-and-templates.md) | Subdomains + custom domains; theme tokens over the Maia base; anti-scope list        | Proposed |
| [0005](0005-validation-before-build.md)     | Pilot before platform: no multi-tenant build until paid-intent signals exist         | Proposed |

Process: copy this template → next number → PR → review → merge. Status transitions: `Proposed` → `Accepted` / `Rejected` / `Superseded by NNNN`. Never edit a merged ADR to change history; write a superseding record.
