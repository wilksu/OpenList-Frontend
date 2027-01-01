export type S3Bucket = {
  name: string
  path: string
}

export type S3AccessKey = {
  name: string
  access_key_id: string
  secret_access_key: string
  buckets?: string[]
  read_only?: boolean
  rate_limit?: number
  disabled?: boolean
}

const AK_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
const SK_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

/**
 * Generates uniform random characters using rejection sampling via Web Crypto.
 * Refuses to fall back to Math.random() for secret credentials.
 */
function randomChars(alphabet: string, length: number): string {
  const getRandomValues = globalThis.crypto?.getRandomValues?.bind(
    globalThis.crypto,
  )
  if (!getRandomValues) {
    throw new Error(
      "Secure random generator (crypto.getRandomValues) is unavailable",
    )
  }
  const maxByte = Math.floor(256 / alphabet.length) * alphabet.length
  const buf = new Uint8Array(Math.max(length * 2, 32))
  let out = ""
  while (out.length < length) {
    getRandomValues(buf)
    for (let i = 0; i < buf.length && out.length < length; i++) {
      if (buf[i] < maxByte) {
        out += alphabet[buf[i] % alphabet.length]
      }
    }
  }
  return out
}

/**
 * Generates AWS SigV4-safe alphanumeric credentials (no +, /, or =).
 */
export function generateS3Credentials(): {
  access_key_id: string
  secret_access_key: string
} {
  return {
    access_key_id: "OL" + randomChars(AK_ALPHABET, 18),
    secret_access_key: randomChars(SK_ALPHABET, 40),
  }
}

export function parseJsonArraySettingDetailed<T>(
  settings: ReadonlyArray<{ key: string; value: string }>,
  key: string,
): { items: T[]; invalid: boolean } {
  const raw = settings.find((i) => i.key === key)?.value?.trim()
  if (!raw) return { items: [], invalid: false }
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? { items: parsed, invalid: false }
      : { items: [], invalid: true }
  } catch {
    return { items: [], invalid: true }
  }
}

export function parseJsonArraySetting<T>(
  settings: ReadonlyArray<{ key: string; value: string }>,
  key: string,
): T[] {
  return parseJsonArraySettingDetailed<T>(settings, key).items
}

export type S3ValidationResult =
  | {
      ok: true
      buckets: S3Bucket[]
      accessKeys: S3AccessKey[]
      legacyAK: string
      legacySK: string
    }
  | { ok: false; errorKey: string }

/**
 * Normalizes whitespace and validates S3 buckets, access keys, and optional
 * legacy global credentials before saving.
 */
export function normalizeAndValidateS3Config(
  buckets: S3Bucket[],
  accessKeys: S3AccessKey[],
  legacyAK = "",
  legacySK = "",
): S3ValidationResult {
  const normalizedBuckets: S3Bucket[] = []
  const bucketNames = new Set<string>()
  for (const bucket of buckets) {
    const name = bucket.name.trim()
    const path = bucket.path.trim()
    if (name === "" || path === "") {
      return { ok: false, errorKey: "settings.s3_buckets_empty" }
    }
    if (name.includes("/") || name.includes("\\")) {
      return { ok: false, errorKey: "settings.s3_buckets_invalid_name" }
    }
    if (bucketNames.has(name)) {
      return { ok: false, errorKey: "settings.s3_buckets_duplicate_name" }
    }
    bucketNames.add(name)
    normalizedBuckets.push({ name, path })
  }

  const normalizedKeys: S3AccessKey[] = []
  const seenAK = new Set<string>()
  for (const key of accessKeys) {
    const ak = key.access_key_id.trim()
    const sk = key.secret_access_key.trim()
    if (ak === "") {
      return { ok: false, errorKey: "settings.s3_access_keys_empty" }
    }
    if (!key.disabled && sk === "") {
      return { ok: false, errorKey: "settings.s3_access_keys_empty" }
    }
    if (seenAK.has(ak)) {
      return { ok: false, errorKey: "settings.s3_access_keys_duplicate_id" }
    }
    const rateLimit = key.rate_limit ?? 0
    if (!Number.isFinite(rateLimit) || rateLimit < 0) {
      return { ok: false, errorKey: "settings.s3_access_keys_invalid_rate" }
    }
    seenAK.add(ak)

    const cleanedBuckets = Array.from(
      new Set(
        (key.buckets ?? []).map((b) => b.trim()).filter((b) => b.length > 0),
      ),
    )

    normalizedKeys.push({
      name: key.name.trim(),
      access_key_id: ak,
      secret_access_key: sk,
      buckets: cleanedBuckets,
      read_only: !!key.read_only,
      rate_limit: rateLimit,
      disabled: !!key.disabled,
    })
  }

  const trimmedLegacyAK = legacyAK.trim()
  const trimmedLegacySK = legacySK.trim()
  if ((trimmedLegacyAK === "") !== (trimmedLegacySK === "")) {
    return { ok: false, errorKey: "settings.s3_legacy_key_incomplete" }
  }

  return {
    ok: true,
    buckets: normalizedBuckets,
    accessKeys: normalizedKeys,
    legacyAK: trimmedLegacyAK,
    legacySK: trimmedLegacySK,
  }
}

/**
 * Computes effective S3 key counts mirroring backend `resolveAccessKeys()`
 * precedence: multi-key entries override legacy global credentials by
 * `access_key_id`, and a disabled entry masks a matching legacy key.
 */
export function computeS3KeyStatus(
  accessKeys: ReadonlyArray<S3AccessKey>,
  legacyAK = "",
  legacySK = "",
): { activeCount: number; hasConfiguredKeys: boolean } {
  const activeAKs = new Set<string>()
  const disabledAKs = new Set<string>()
  let hasConfiguredKeys = false

  for (const key of accessKeys) {
    const ak = key.access_key_id.trim()
    const sk = key.secret_access_key.trim()
    if (ak !== "" || sk !== "") {
      hasConfiguredKeys = true
    }
    if (ak === "") continue
    if (key.disabled) {
      disabledAKs.add(ak)
      activeAKs.delete(ak)
    } else if (sk !== "") {
      disabledAKs.delete(ak)
      activeAKs.add(ak)
    }
  }

  const trimmedLegacyAK = legacyAK.trim()
  const trimmedLegacySK = legacySK.trim()
  if (trimmedLegacyAK !== "" || trimmedLegacySK !== "") {
    hasConfiguredKeys = true
  }
  if (
    trimmedLegacyAK !== "" &&
    trimmedLegacySK !== "" &&
    !disabledAKs.has(trimmedLegacyAK) &&
    !activeAKs.has(trimmedLegacyAK)
  ) {
    activeAKs.add(trimmedLegacyAK)
  }

  return { activeCount: activeAKs.size, hasConfiguredKeys }
}
