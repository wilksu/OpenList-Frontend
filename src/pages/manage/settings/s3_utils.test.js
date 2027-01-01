import test from "node:test"
import assert from "node:assert/strict"
import {
  computeS3KeyStatus,
  generateS3Credentials,
  normalizeAndValidateS3Config,
  parseJsonArraySetting,
  parseJsonArraySettingDetailed,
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

test("parseJsonArraySettingDetailed flags malformed or non-array JSON", () => {
  assert.deepEqual(parseJsonArraySettingDetailed([], "s3_access_keys"), {
    items: [],
    invalid: false,
  })
  assert.deepEqual(
    parseJsonArraySettingDetailed(
      [{ key: "s3_access_keys", value: "   " }],
      "s3_access_keys",
    ),
    { items: [], invalid: false },
  )
  assert.deepEqual(
    parseJsonArraySettingDetailed(
      [{ key: "s3_access_keys", value: "{broken" }],
      "s3_access_keys",
    ),
    { items: [], invalid: true },
  )
  assert.deepEqual(
    parseJsonArraySettingDetailed(
      [{ key: "s3_access_keys", value: '{"not":"array"}' }],
      "s3_access_keys",
    ),
    { items: [], invalid: true },
  )
  assert.deepEqual(
    parseJsonArraySettingDetailed(
      [{ key: "s3_access_keys", value: '[{"access_key_id":"AK1"}]' }],
      "s3_access_keys",
    ),
    { items: [{ access_key_id: "AK1" }], invalid: false },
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

test("normalizeAndValidateS3Config allows empty secret for disabled keys but rejects empty AK or enabled empty SK", () => {
  const disabledEmptySecret = normalizeAndValidateS3Config(
    [],
    [
      {
        name: "config-override",
        access_key_id: " CFGAK1 ",
        secret_access_key: "   ",
        disabled: true,
      },
    ],
  )
  assert.equal(disabledEmptySecret.ok, true)
  if (disabledEmptySecret.ok) {
    assert.equal(disabledEmptySecret.accessKeys[0].access_key_id, "CFGAK1")
    assert.equal(disabledEmptySecret.accessKeys[0].secret_access_key, "")
    assert.equal(disabledEmptySecret.accessKeys[0].disabled, true)
  }

  const enabledEmptySecret = normalizeAndValidateS3Config(
    [],
    [
      {
        name: "enabled-no-sk",
        access_key_id: "AK1",
        secret_access_key: "   ",
        disabled: false,
      },
    ],
  )
  assert.deepEqual(enabledEmptySecret, {
    ok: false,
    errorKey: "settings.s3_access_keys_empty",
  })

  const disabledEmptyAK = normalizeAndValidateS3Config(
    [],
    [
      {
        name: "disabled-no-ak",
        access_key_id: "   ",
        secret_access_key: "",
        disabled: true,
      },
    ],
  )
  assert.deepEqual(disabledEmptyAK, {
    ok: false,
    errorKey: "settings.s3_access_keys_empty",
  })
})

test("computeS3KeyStatus mirrors backend resolveAccessKeys precedence", () => {
  // Open mode when both multi-key and legacy are empty
  assert.deepEqual(computeS3KeyStatus([], "", ""), {
    activeCount: 0,
    hasConfiguredKeys: false,
  })
  assert.deepEqual(computeS3KeyStatus([], "   ", "  "), {
    activeCount: 0,
    hasConfiguredKeys: false,
  })

  // Overlapping access_key_id between s3_access_keys and legacyAK is deduplicated to 1 active key
  assert.deepEqual(
    computeS3KeyStatus(
      [
        {
          name: "override",
          access_key_id: " AK1 ",
          secret_access_key: "SK_NEW",
          disabled: false,
        },
      ],
      "AK1",
      "SK_LEGACY",
    ),
    { activeCount: 1, hasConfiguredKeys: true },
  )

  // Distinct active multi-key + legacy key = 2 active keys
  assert.deepEqual(
    computeS3KeyStatus(
      [
        {
          name: "k1",
          access_key_id: "AK1",
          secret_access_key: "SK1",
          disabled: false,
        },
      ],
      "AK2",
      "SK2",
    ),
    { activeCount: 2, hasConfiguredKeys: true },
  )

  // Disabled entry in s3_access_keys masks matching legacyAK -> 0 active keys, all disabled
  assert.deepEqual(
    computeS3KeyStatus(
      [
        {
          name: "disable-legacy",
          access_key_id: " AK1 ",
          secret_access_key: "",
          disabled: true,
        },
      ],
      "AK1",
      "SK1",
    ),
    { activeCount: 0, hasConfiguredKeys: true },
  )

  // Disabled entry for another key leaves distinct legacy key active
  assert.deepEqual(
    computeS3KeyStatus(
      [
        {
          name: "disabled-other",
          access_key_id: "AK_OTHER",
          secret_access_key: "",
          disabled: true,
        },
      ],
      "AK_LEGACY",
      "SK_LEGACY",
    ),
    { activeCount: 1, hasConfiguredKeys: true },
  )

  // Incomplete legacy key marks hasConfiguredKeys true while activeCount remains 0
  assert.deepEqual(computeS3KeyStatus([], "ONLY_AK", ""), {
    activeCount: 0,
    hasConfiguredKeys: true,
  })
})
