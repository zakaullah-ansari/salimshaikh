import { PrismaPg } from "@prisma/adapter-pg"
import { Pool, type PoolConfig } from "pg"
import { PrismaClient } from "./generated/prisma/client"

export type { PrismaClient } from "./generated/prisma/client"

/**
 * Serverless-safe defaults for a warm Vercel function instance talking to
 * Neon's pooled (-pooler) endpoint. PgBouncer handles real connection pooling;
 * each lambda keeps only a tiny local pool and exits cleanly in CLI scripts.
 */
const DEFAULT_POOL_CONFIG: PoolConfig = {
  max: 3,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
  allowExitOnIdle: true,
}

export function createPrismaClient(
  connectionString: string,
  poolConfig: PoolConfig = {}
): PrismaClient {
  const pool = new Pool({
    ...DEFAULT_POOL_CONFIG,
    ...poolConfig,
    connectionString,
  })

  return new PrismaClient({
    adapter: new PrismaPg(pool),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  })
}

interface PrismaGlobal {
  prismaClient?: PrismaClient
}

const globalForPrisma = globalThis as typeof globalThis & PrismaGlobal

/**
 * Lazy, hot-reload-safe singleton on the pooled `DATABASE_URL`.
 * Initialization happens on first property access so importing `@workspace/db`
 * during static builds without credentials never opens a pool or throws.
 */
export function getPrisma(): PrismaClient {
  if (globalForPrisma.prismaClient) {
    return globalForPrisma.prismaClient
  }

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy apps/web/.env.example to apps/web/.env.local (use the Neon -pooler URL)."
    )
  }

  const client = createPrismaClient(connectionString)
  globalForPrisma.prismaClient = client
  return client
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrisma() as unknown as Record<PropertyKey, unknown>
    const value = Reflect.get(client, property, client)
    return typeof value === "function" ? value.bind(client) : value
  },
})

/** Graceful shutdown helper for one-off scripts (tests, seeds). */
export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.prismaClient) {
    await globalForPrisma.prismaClient.$disconnect()
    globalForPrisma.prismaClient = undefined
  }
}
