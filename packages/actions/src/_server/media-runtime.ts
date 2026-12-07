import "server-only"

import { parseR2Env, unconfiguredR2EnvKeys } from "@workspace/schemas"
import { ServiceError, type MediaStorageDeps } from "@workspace/services"
import { createR2Storage } from "./r2-storage"

function requireGrantSecret(): string {
  const secret = process.env.SESSION_SECRET ?? ""
  if (secret.length < 32) {
    throw new ServiceError(
      "CONFLICT",
      "SESSION_SECRET must be at least 32 characters before uploads can be signed."
    )
  }
  return secret
}

export function getMediaStorageDeps(): MediaStorageDeps {
  const r2 = parseR2Env(process.env)
  const missing = unconfiguredR2EnvKeys(process.env)
  return {
    storage: r2 ? createR2Storage(r2) : null,
    grantSecret: requireGrantSecret(),
    publicBaseUrl: r2?.R2_PUBLIC_URL ?? null,
    missingKeys: missing,
  }
}
