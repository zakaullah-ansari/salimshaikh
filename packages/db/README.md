# `@workspace/db` — Prisma 6.19.3 + Neon PostgreSQL

Single source of persistence truth for the portfolio and single-admin panel.
No second ORM, no `db push` in production, no Prisma imports outside
`packages/db` and pure services (`packages/services`).

## 1. Neon URLs (pooled vs. direct)

Create a free Neon project and copy **two** connection strings into
`apps/web/.env.local` (see `apps/web/.env.example`) and Vercel Project Settings:

| Variable       | Neon host                                                      | Used by                                                                | Why                                                                                                                              |
| -------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Contains **`-pooler`** (`ep-xxxx-pooler.REGION.aws.neon.tech`) | Runtime queries (`packages/db/src/client.ts`) on Vercel                | PgBouncer transaction pooling prevents exhausting Neon Free connections across serverless invocations.                           |
| `DIRECT_URL`   | **No `-pooler`** (`ep-xxxx.REGION.aws.neon.tech`)              | `prisma migrate dev`, `prisma migrate deploy`, `prisma migrate status` | DDL, advisory locks, and multi-statement migration scripts require a direct Postgres connection, not PgBouncer transaction mode. |

Both stay in `schema.prisma` (locked on Prisma `6.19.3`):

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

## 2. Rust-free WASM mode (`engine: "js"` + `engineType = "client"`)

`prisma@6.19.3` bundles `schema_engine_bg.wasm` and
`query_compiler_bg.postgresql.wasm` inside the npm packages themselves.
Using:

- `prisma.config.ts` → `experimental: { adapter: true }`, `engine: "js"`, `adapter`
  backed by `@prisma/adapter-pg@6.19.3` + `pg`
- `schema.prisma` → `generator client { provider = "prisma-client"; engineType = "client" }`

means **zero downloads from `binaries.prisma.sh`** during `generate`, `migrate`,
or Vercel builds, smaller serverless bundles, and no Rust query-engine binary to
match against Vercel's runtime.

### Adapter compatibility note (Prisma 6.19.3)

Prisma 6.19.3's WASM schema engine submits an entire migration file via
`executeRaw({ sql, args: [] })`. `@prisma/adapter-pg@6.19.3` forwards
`values: []` to `node-postgres`, which switches to the extended query protocol —
and Postgres rejects multi-statement scripts there
(`cannot insert multiple commands into a prepared statement`).
`prisma.config.ts` wraps the CLI migration connection so zero-parameter SQL runs
through `pool.query(sql)` without a `values` array (Postgres simple query
protocol, identical to Prisma's native Rust schema engine, including
`$$ ... $$` PL/pgSQL bodies).

## 3. Commands

Run from the repo root:

```bash
pnpm --filter @workspace/db generate         # regenerate src/generated/prisma (offline-safe)
pnpm --filter @workspace/db migrate:dev      # local/dev migration against DIRECT_URL (shadow DB)
pnpm --filter @workspace/db migrate:deploy   # production/CI: apply committed migrations only
pnpm --filter @workspace/db migrate:status   # check applied vs. pending migrations
pnpm --filter @workspace/db seed             # idempotent seed (implemented in Phase 6 Step 11)
pnpm --filter @workspace/db typecheck
pnpm --filter @workspace/db lint
```

Environment loading: Prisma skips auto `.env` loading when `prisma.config.ts`
exists, so the config loads `apps/web/.env.local` → root `.env.local` →
`packages/db/.env.local` → `packages/db/.env` via Node's built-in
`process.loadEnvFile` (already-exported shell/CI variables always win).
If no URLs are set, `generate` uses a non-secret offline placeholder; live
migration commands require real Neon credentials.

## 4. Conventions

- **snake_case everywhere in Postgres:** tables use `@@map`, columns use `@map`,
  enums use `@@map`.
- **Append-only `audit_logs`:** no `updatedAt`, `actor` FK is `onDelete: Restrict`,
  `actor_email` snapshots the actor's email at write time, and DB triggers
  (`reject_audit_log_mutation`) reject `UPDATE`, `DELETE`, and `TRUNCATE` even
  for Neon's table-owning role (Neon roles are table owners, so `REVOKE` alone
  would not stop them). Triggers are invisible to Prisma drift detection.
- **Media referential integrity:** `profile.avatar_media_id`,
  `profile.resume_media_id`, `settings.og_image_media_id`,
  `articles.cover_media_id`, `blogs.cover_media_id`, and
  `certifications.media_id` use `onDelete: Restrict` with explicit FK indexes so
  in-use media cannot be deleted.
- **Verified media uploads (Step 8):** `@workspace/services` issues a 10-minute
  HMAC grant + local AWS SigV4 presigned PUT (`uploads/YYYY/<uuid>.<ext>`, ≤ 5 MB;
  images ≤ 40 MP with required alt text). `confirmMediaUpload` re-verifies actor,
  expiry, stored `Content-Length` / `Content-Type`, and leading magic bytes
  before inserting `Media` (idempotent by unique `key`). Unconfirmed R2 objects
  are never referenced; configure an R2 lifecycle rule for abandoned `uploads/`.
- **Media trash & permanent delete:** moving to trash sets `deleted_at` only when
  zero live or soft-deleted owners reference the file. Permanent delete requires
  trash + exact filename + zero references, deletes the DB row first (FK
  `Restrict` stays authoritative), then deletes the R2 object best-effort so a
  live DB row can never point at an already-deleted object.
- **R2 endpoint:** defaults to path-style
  `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com/<R2_BUCKET>/<key>`; optional
  `R2_ENDPOINT` overrides the S3 base URL (HTTPS off-loopback). CSP `img-src` /
  `connect-src` are derived per request from valid `R2_PUBLIC_URL` / `R2_ENDPOINT`.
- **Audit viewer (Step 9):** `/admin/audit` is read-only end to end (no update or
  delete service/action exists). List rows carry only summary metadata (never
  full snapshots, IPs, or user agents); full snapshots load per entry behind
  `requireAdmin()` and are re-redacted on read. Tolerant `normalizeAuditDiff`
  handles Prisma `JsonNull` sentinels and historical JSON without failing the
  page, live titles/links are batch-resolved (soft-deleted content keeps its
  `/edit` link, permanently deleted targets never link), and custom date filters
  use exact `Asia/Kolkata` (+05:30) calendar bounds matching displayed timestamps.
- **Sessions:** store only a SHA-256 token hash (`token_hash` unique), never the
  raw cookie; indexed on `admin_id`, `expires_at`, and `idle_expires_at`.
  `rotated_from_id` is a plain column (not an FK) so rotated-out session rows can
  be deleted immediately without breaking the audit chain reference.
- **Singletons:** `Profile` and `Settings` use `key = 'default'`.
- **Content models (migration `00000000000001_content_models`):** `Settings`,
  `Publication`, `Specialization`, `Article`, `Achievement`, `Blog`,
  `Certification`, `Teaching`, `Education`, `Experience`, and `Faq` complete the
  16-model schema. All content rows carry `status`, `order`, `created_at`,
  `updated_at`, and soft-delete `deleted_at` with composite public-list indexes;
  `authors`/`tags`/`topics`/`highlights` are native Postgres `TEXT[]`.
- **Client singleton:** `src/client.ts` lazily initializes a `globalThis`-cached
  `PrismaClient` on `DATABASE_URL` with a small per-lambda `pg.Pool`
  (`max: 3`, `allowExitOnIdle: true`). Importing the package at build time never
  opens a socket.
- **Explicit mappers:** `src/mappers.ts` converts Prisma rows into
  `@workspace/schemas` domain objects; `toAdminPublic` never leaks
  `password_hash`, and JSONB arrays are item-validated on read.
- **Transactions:** use short `$transaction` blocks only for tight in-memory
  multi-writes (reorder, upsert + relations); never hold a transaction across
  network calls (R2, Upstash, `after()`).
- **Generated output:** `src/generated/` is gitignored and regenerated by
  `pnpm build` (`turbo.json` runs `@workspace/db#generate` before builds).
