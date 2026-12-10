import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

// Prisma 6.19.3's CLI inspects env("DATABASE_URL") / env("DIRECT_URL") from
// `process.env` BEFORE evaluating `prisma.config.ts`. Populate env first so
// the CLI never silently falls back to downloading native Rust engines.
const packageDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
)
const envFiles = [
  "../../apps/web/.env.local",
  "../../.env.local",
  ".env.local",
  ".env",
]

for (const relative of envFiles) {
  const envFile = path.resolve(packageDir, relative)
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile)
  }
}

const [command] = process.argv.slice(2)
const OFFLINE_URL = "postgresql://offline:offline@localhost:5432/offline"

if (command === "generate") {
  // `prisma generate` never opens a socket; placeholders only satisfy P1012.
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = OFFLINE_URL
  if (!process.env.DIRECT_URL) process.env.DIRECT_URL = OFFLINE_URL
} else if (!process.env.DIRECT_URL && !process.env.DATABASE_URL) {
  console.error(
    "[db] DIRECT_URL (or DATABASE_URL) is required for live Prisma commands.\n" +
      "Copy apps/web/.env.example to apps/web/.env.local with your Neon URLs."
  )
  process.exit(1)
}

const cliEntry = fileURLToPath(import.meta.resolve("prisma/build/index.js"))
// Run the CLI from the package directory so it always picks up
// `prisma.config.ts` (engine: "js") regardless of the caller's cwd — otherwise
// it falls back to downloading the native schema engine.
const child = spawn(process.execPath, [cliEntry, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
  cwd: packageDir,
})

child.on("error", (error) => {
  console.error("[db] Failed to start Prisma CLI:", error.message)
  process.exit(1)
})

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
  } else {
    process.exit(code ?? 1)
  }
})
