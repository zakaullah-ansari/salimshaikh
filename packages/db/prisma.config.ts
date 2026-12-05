import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaPg } from "@prisma/adapter-pg"
import { Pool } from "pg"
import { defineConfig } from "prisma/config"

// Prisma skips automatic `.env` loading when `prisma.config.ts` is present.
// Node 20.12+ provides `process.loadEnvFile` natively; already-exported shell/CI
// variables take precedence over values in these files.
const packageDir = path.dirname(fileURLToPath(import.meta.url))
const envFiles = [
  path.resolve(packageDir, "../../apps/web/.env.local"),
  path.resolve(packageDir, "../../.env.local"),
  path.resolve(packageDir, ".env.local"),
  path.resolve(packageDir, ".env"),
]

for (const envFile of envFiles) {
  if (existsSync(envFile)) {
    // Mutates process.env in place without overwriting already-set keys.
    process.loadEnvFile(envFile)
  }
}

type MigrationConnection = Awaited<ReturnType<PrismaPg["connect"]>>
type SqlQuery = Parameters<MigrationConnection["executeRaw"]>[0]

/**
 * Prisma 6.19.3's WASM schema engine sends whole multi-statement migration
 * scripts through `executeRaw({ sql, args: [] })`. `@prisma/adapter-pg` passes
 * `values: []` to node-postgres, which selects the extended query protocol and
 * makes Postgres reject multi-statement scripts ("cannot insert multiple
 * commands into a prepared statement"). Calling `pool.query(sql)` with no
 * `values` array uses the simple query protocol, matching Prisma's native
 * Rust schema engine (and supporting `$$ ... $$` PL/pgSQL bodies).
 */
function useSimpleProtocolForUnboundSql(
  connection: MigrationConnection
): MigrationConnection {
  const executeRaw = connection.executeRaw.bind(connection)
  const pool = connection.underlyingDriver()

  connection.executeRaw = async (query: SqlQuery): Promise<number> => {
    if (query.args.length === 0) {
      const result = await pool.query(query.sql)
      return result.rowCount ?? 0
    }
    return executeRaw(query)
  }

  return connection
}

const OFFLINE_PLACEHOLDER_URL =
  "postgresql://offline:offline@localhost:5432/offline"
const connectionString =
  process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? OFFLINE_PLACEHOLDER_URL

if (
  connectionString === OFFLINE_PLACEHOLDER_URL &&
  !process.argv.includes("generate")
) {
  console.warn(
    "[prisma.config] DIRECT_URL/DATABASE_URL not set; using offline placeholder. `prisma generate` works offline; live DB commands require real Neon URLs."
  )
}

export default defineConfig({
  experimental: {
    adapter: true,
  },
  // Rust-free WASM schema engine (bundled in `prisma@6.19.3`): no native binary
  // downloads from binaries.prisma.sh on Vercel or restricted CI environments.
  engine: "js",
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  adapter: async () => {
    const factory = new PrismaPg(new Pool({ connectionString }))
    return {
      provider: factory.provider,
      adapterName: factory.adapterName,
      connect: async () =>
        useSimpleProtocolForUnboundSql(await factory.connect()),
      connectToShadowDb: async () =>
        useSimpleProtocolForUnboundSql(await factory.connectToShadowDb()),
    }
  },
})
