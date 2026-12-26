import test from "node:test"
import assert from "node:assert/strict"
import {
  generateS3Credentials,
  normalizeAndValidateS3Config,
  parseJsonArraySetting,
} from "./s3_utils.ts"

test("generateS3Credentials produces SigV4-safe alphanumeric credentials", () => {
  for (let i = 0; i < 20; i++) {
    const { access_key_id, secret_access_key } = generateS3Credentials()
    assert.match(access_key_id, /^OL[A-Z0-9]{18}$/)
    assert.match(secret_access_key, /^[A-Za-z0-9]{40}$/)
  }
})

test("parseJsonArraySetting handles missing, invalid, and valid JSON arrays", () => {
  assert.deepEqual(parseJsonArraySetting([], "s3_buckets"), [])
  assert.deepEqual(
    parseJsonArraySetting([{ key: "s3_buckets", value: "{bad" }], "s3_buckets"),
    [],
  )
  assert.deepEqual(
    parseJsonArraySetting(
      [{ key: "s3_buckets", value: '[{"name":"a","path":"/a"}]' }],
      "s3_buckets",
    ),
    [{ name: "a", path: "/a" }],
  )
})

test("normalizeAndValidateS3Config trims inputs and catches invalid configs", () => {
  const valid = normalizeAndValidateS3Config(
    [{ name: " thunder-bak ", path: " /thunder " }],
    [
      {
        name: " kopia ",
        access_key_id: " OL1234567890ABCDEFGH ",
        secret_access_key: " secret123 ",
        buckets: [" thunder-bak ", "thunder-bak", " "],
        read_only: true,
        rate_limit: 5,
      },
    ],
  )
  assert.equal(valid.ok, true)
  if (valid.ok) {
    assert.deepEqual(valid.buckets, [{ name: "thunder-bak", path: "/thunder" }])
    assert.deepEqual(valid.accessKeys[0].buckets, ["thunder-bak"])
    assert.equal(valid.accessKeys[0].access_key_id, "OL1234567890ABCDEFGH")
  }

  const dupBucket = normalizeAndValidateS3Config(
    [
      { name: "b", path: "/1" },
      { name: " b ", path: "/2" },
    ],
    [],
  )
  assert.deepEqual(dupBucket, {
    ok: false,
    errorKey: "settings.s3_buckets_duplicate_name",
  })

  const dupAK = normalizeAndValidateS3Config(
    [],
    [
      { name: "k1", access_key_id: "AK1", secret_access_key: "SK1" },
      { name: "k2", access_key_id: " AK1 ", secret_access_key: "SK2" },
    ],
  )
  assert.deepEqual(dupAK, {
    ok: false,
    errorKey: "settings.s3_access_keys_duplicate_id",
  })

  const badBucket = normalizeAndValidateS3Config(
    [{ name: "bad/name", path: "/a" }],
    [],
  )
  assert.deepEqual(badBucket, {
    ok: false,
    errorKey: "settings.s3_buckets_invalid_name",
  })

  const partialLegacy = normalizeAndValidateS3Config([], [], "ONLYAK", "")
  assert.deepEqual(partialLegacy, {
    ok: false,
    errorKey: "settings.s3_legacy_key_incomplete",
  })
})
