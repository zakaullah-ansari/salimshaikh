# Delivery kit — Dr. Salim G. Shaikh's academic portfolio

**For:** the web team performing the go-live · **Companion doc:** `docs/handoff.md` (owner-facing) · **Repo:** `zakaullah-ansari/salimshaikh`, branch `arena/7e04666e-salimshaikh` (PR #1)

This is the technical runbook: every account to create, every environment variable, in the order that works. Nothing here requires code changes. Total wall-clock: ~60–90 minutes, most of it waiting for DNS.

---

## 0. The delivery message (copy-paste)

> Dear Dr. Shaikh,
>
> Your academic website is ready for your review. Everything is private for now — nothing is public until you sign off (see the checklist and approval sheet we shared separately, `docs/handoff.md`).
>
> To take it live we need from you: (1) your canonical Google Scholar URL, (2) your LinkedIn URL, (3) a portrait photo you own the rights to, (4) your preferred domain name, (5) your sign-off on every fact on the site. You already have the admin password from us in person.
>
> Once you confirm, we publish within the hour. After go-live you can change any text yourself from the admin panel — no developer needed.

Send this with `docs/handoff.md` attached or printed.

---

## 1. Accounts to create (all free to start; upgrades noted)

| #   | Service                                       | Why                                                 | Recommended tier                                                                                           |
| --- | --------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | **Neon** (neon.com)                           | Postgres database (content + admin users)           | **Launch** (~usage-priced, scale-to-zero; Free suspends compute if you exceed limits — not for production) |
| 2   | **Vercel** (vercel.com)                       | Hosting + CDN + TLS                                 | **Hobby** (free; personal, non-commercial). Pro only if the site becomes commercial/institution-managed    |
| 3   | **Cloudflare R2** (cloudflare.com → R2)       | Media storage (photos, PDFs) — free egress          | Free tier is ample (10 GB storage, zero egress fees)                                                       |
| 4   | **Upstash** (upstash.com)                     | Redis REST for the login rate limiter (fail-closed) | Free tier is ample (low thousands of commands/day)                                                         |
| 5   | **Domain registrar** (Cloudflare, Namecheap…) | The domain itself                                   | ~₹800–1,200/yr for `.com`                                                                                  |
| 6   | GitHub access                                 | Vercel imports the repo from GitHub                 | Existing account                                                                                           |

**Total recurring cost at rest:** domain fee only (≈ ₹70–100/month equivalent). Neon Launch idles at pennies; R2/Upstash/Vercel Hobby cost nothing at this traffic level.

---

## 2. Neon (database) — exact steps

1. Sign up at neon.com → **Create project** → name `salimshaikh-portfolio`, region **closest to your visitors** (Mumbai → `aws-ap-south-1` if offered; otherwise `us-east-1`/`eu-central-1`).
2. On the project dashboard → **Connection string**, you need **two** URLs:
   - **Pooled** (host contains `-pooler`) → this is `DATABASE_URL`
   - **Direct** (host without `-pooler`) → this is `DIRECT_URL` (migrations only)
     Both need `?sslmode=require`.
3. Upgrade the project to **Launch** (Settings → Billing). Do not launch production on Free — exceeding the monthly allowance suspends compute until the next cycle (site down, no bill, no warning).
4. **Never** run migrations against the pooled URL. The pooled endpoint is PgBouncer transaction-mode: it does not support `SET`, advisory locks across transactions, or temp tables.

## 3. Session secret

```bash
openssl rand -base64 48
```

Paste the output as `SESSION_SECRET`. Minimum 32 characters; never reuse another secret; never commit it.

## 4. Cloudflare R2 (media) — exact steps

1. Cloudflare dashboard → **R2** → **Create bucket** → name `salimshaikh-portfolio-media`.
2. **R2 → Manage API tokens → Create API token** → permissions **Object Read & Write**, scoped to that bucket only. It shows `Access Key ID` and `Secret Access Key` **once** — copy both.
3. `R2_ACCOUNT_ID` = your Cloudflare account ID (dashboard right sidebar).
4. **Public access:** either enable the bucket's `r2.dev` public URL (fine to start) or attach a custom domain (e.g. `media.<domain>`) under the bucket's **Settings → Public access**. Use the resulting base URL, no trailing slash, as `R2_PUBLIC_URL`. `https://` required in production.
5. **Bucket CORS** (required for direct browser upload from the admin panel): add CORS policy —
   `AllowedOrigins`: `["https://<final-domain>", "http://localhost:3000"]` ·
   `AllowedMethods`: `["PUT", "HEAD", "GET"]` ·
   `AllowedHeaders`: `["Content-Type"]` ·
   `ExposeHeaders`: `["ETag"]`
6. Optional hygiene: lifecycle rule deleting unconfirmed `uploads/` objects older than 1 day.

> If you skip R2 entirely, the site works — admin login, all content CRUD, and media _browsing_ function; only upload/delete of files is disabled (fails closed). Set the R2 keys later without redeploying code, just by adding env vars and redeploying.

## 5. Upstash (login rate limiter)

1. upstash.com → **Create database** → Regional, same region as Neon if possible → name `portfolio-login`.
2. Copy **REST URL** and **REST token** → `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
3. That's all — the limiter (5 attempts / 15 min, fail-closed) needs no schema.

## 6. Vercel (hosting) — exact steps

1. vercel.com → **Add New → Project → Import** `zakaullah-ansari/salimshaikh`.
2. Framework: **Next.js** (auto-detected). Root directory: `apps/web`. Install command `pnpm install` (auto), build command `pnpm build` (auto).
3. **Environment Variables** (Production + Preview):

   | Variable                   | Value                                                   | Source   |
   | -------------------------- | ------------------------------------------------------- | -------- |
   | `DATABASE_URL`             | pooled Neon URL                                         | §2       |
   | `DIRECT_URL`               | direct Neon URL                                         | §2       |
   | `SESSION_SECRET`           | output of `openssl rand -base64 48`                     | §3       |
   | `UPSTASH_REDIS_REST_URL`   | Upstash REST URL                                        | §5       |
   | `UPSTASH_REDIS_REST_TOKEN` | Upstash REST token                                      | §5       |
   | `NEXT_PUBLIC_SITE_URL`     | `https://<final-domain>` — set AFTER domain attach (§8) | you pick |
   | `R2_ACCOUNT_ID`            | Cloudflare account ID                                   | §4       |
   | `R2_ACCESS_KEY_ID`         | R2 token access key                                     | §4       |
   | `R2_SECRET_ACCESS_KEY`     | R2 token secret                                         | §4       |
   | `R2_BUCKET`                | `salimshaikh-portfolio-media`                           | §4       |
   | `R2_PUBLIC_URL`            | R2 public base URL (no trailing slash)                  | §4       |

   `ADMIN_SEED_*` vars are **not** set in Vercel — they belong only on the machine running the seed (§7).

4. **Deploy.** First build verifies end-to-end; it needs no live database (build is secret-free by design).
5. Then run the database setup from your laptop (§7) — the deployed site will 500/fallback on data pages until migrations + seed complete (public pages degrade to the verified static baseline rather than white-screening, but do not demo it before §7 is done).

## 7. Migrations + admin seed (one time, from a laptop)

```bash
# clone the repo at the delivery commit (PR #1 head)
git clone https://github.com/zakaullah-ansari/salimshaikh.git
cd salimshaikh && pnpm install

# point at the PRODUCTION database (direct URL for migrations)
export DIRECT_URL="<direct-neon-url>"
export DATABASE_URL="<pooled-neon-url>"

pnpm --filter @workspace/db migrate:deploy   # creates/updates all tables
pnpm --filter @workspace/db migrate:status   # confirm: Database schema is up to date

# seed the single admin account (choose the real values now)
export ADMIN_SEED_EMAIL="dr.salimshaikh@<domain>"
export ADMIN_SEED_PASSWORD="<strong password, min 12 chars — deliver in person>"
export ADMIN_SEED_NAME="Dr. Salim G. Shaikh"
export SESSION_SECRET="<same value as Vercel>"
export UPSTASH_REDIS_REST_URL="..." && export UPSTASH_REDIS_REST_TOKEN="..."
export NEXT_PUBLIC_SITE_URL="https://<final-domain>"
pnpm --filter @workspace/db seed
```

The seed is idempotent (running it twice does not duplicate or reset anything unintentionally — but do not re-run casually; it exists for first-time bootstrap).

> **Site URL is stored in the database.** The seed saves `NEXT_PUBLIC_SITE_URL` as the site's canonical origin, and that stored value takes precedence over the env var for canonicals, the sitemap, robots.txt and share cards. Re-seeding does not overwrite it. The seed therefore **refuses to run against a remote database** unless `NEXT_PUBLIC_SITE_URL` is a public `https://` origin. This guards against an unset variable or a `localhost` value picked up from `apps/web/.env.local`. (`SEED_ALLOW_LOCAL_SITE_URL=1` overrides this for remote _dev_ databases only.)

## 8. Domain + DNS

1. Register the chosen domain.
2. Vercel project → **Settings → Domains → Add** `<final-domain>` (and `www` if wanted, redirecting to apex).
3. Vercel shows the exact records to create at the registrar:
   - apex `@` → **A** record → `76.76.21.21` (Vercel apex IP)
   - `www` → **CNAME** → `cname.vercel-dns.com`
     (Use exactly what Vercel displays — IPs/targets occasionally change.)
4. Wait for DNS + automatic TLS (usually < 30 min). Then set `NEXT_PUBLIC_SITE_URL=https://<final-domain>` in Vercel env and **redeploy** (Deployments → … → Redeploy). **Also confirm Admin → Settings → Site URL shows the same origin.** The database value wins for sitemap/OG/canonicals, so if the seed ran with a different URL, correct it there; the env var alone will not.
5. If you later attach `media.<domain>` for R2, no site redeploy is needed — only `R2_PUBLIC_URL` changes.

## 9. Go-live day verification (15 minutes)

- [ ] `https://<domain>` loads over TLS; padlock; HSTS present
- [ ] `/login` → sign in as the seeded admin → lands on `/admin`
- [ ] Edit one harmless fact (e.g. FAQ order), save, see it on the public page, revert it
- [ ] `/sitemap.xml` and `/robots.txt` respond with the final domain (no `localhost`, no `*.vercel.app`)
- [ ] Share the URL in a private chat — unfurl shows the OG image, name, role
- [ ] Sign out; confirm `/admin` redirects to `/login`
- [ ] Wrong-password ×6 attempts trip the rate limiter (message appears, not a stack trace)
- [ ] Dr. Shaikh approves the approval sheet in `docs/handoff.md` §4 and signs it

Rollback at any point: Vercel → previous deployment → **Instant Rollback**. Database rollback: Neon PITR (7-day on Launch).

## 10. Credential custody

- Deliver the admin password **in person or via a password manager share** — never email/WhatsApp/plain text.
- Dr. Shaikh receives: domain registrar login, Vercel team seat (Viewer), and the admin login. He does **not** need Neon/Upstash/R2/GitHub access day-to-day.
- The web team revokes its own access after 30 days of stable operation, at his request.
- `SESSION_SECRET` rotation (if ever needed): set new value in Vercel → redeploy → all existing sessions invalidate; Dr. Shaikh logs in once more. No data impact.

## 11. Known limitations (honest list)

- Public pages degrade to a verified static baseline if the database is unreachable (content never disappears into a white screen) — but if that fallback triggers persistently, treat it as an incident, not a feature.
- Media uploads fail closed until R2 is configured (see §4 note).
- Login rate limiter fails closed: if Upstash is down, admin login is unavailable (public site unaffected). Check status.upstash.com before panicking.
- Publications/articles import from Google Scholar is a **manual** process in this version; OpenAlex (CC0) import is planned (see ADR-0004) and not part of this delivery.
- This is a single-admin site by design. No public signups, comments, or submissions.

## 12. Pre-merge gate for PR #1

Production deploy from `main` should happen only after: **CI green on the head commit** (currently passing, run 48324406264), **Dr. Shaikh's content approval**, and **this checklist's account setup (§2–§8) complete**. Merge PR #1 with squash, then point Vercel at `main`.
