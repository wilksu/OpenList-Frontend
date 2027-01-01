import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  Text,
  VStack,
  useColorModeValue,
} from "@hope-ui/solid"
import { createMemo, createSignal, Match, Show, Switch } from "solid-js"
import { createStore } from "solid-js/store"
import { useFetch, useManageTitle, useT } from "~/hooks"
import { setSettings as renewSettings } from "~/store"
import {
  Flag,
  Group,
  PEmptyResp,
  PResp,
  Resp,
  SettingItem,
  Type,
} from "~/types"
import {
  getTarget,
  handleResp,
  handleRespWithoutAuthAndNotify,
  notify,
  r,
} from "~/utils"
import S3AccessKeys from "./S3AccessKeys"
import S3Buckets from "./S3Buckets"
import { S3CredentialFields } from "./S3CredentialFields"
import {
  computeS3KeyStatus,
  generateS3Credentials,
  normalizeAndValidateS3Config,
  parseJsonArraySettingDetailed,
  S3AccessKey,
  S3Bucket,
} from "./s3_utils"

const S3Settings = () => {
  const t = useT()
  useManageTitle(`manage.sidemenu.s3`)

  const [settingsLoading, getSettings] = useFetch((): PResp<SettingItem[]> =>
    r.get(`/admin/setting/list?group=${Group.S3}`),
  )
  const [settings, setSettings] = createStore<SettingItem[]>([])
  const [loaded, setLoaded] = createSignal(false)
  const [showLegacy, setShowLegacy] = createSignal(false)
  const [showLegacySecret, setShowLegacySecret] = createSignal(false)

  const sectionBg = useColorModeValue("$neutral2", "$neutral2")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const upsertSetting = (key: string, value: string) => {
    const exists = settings.some((i) => i.key === key)
    if (exists) {
      setSettings((i) => i.key === key, "value", value)
    } else {
      setSettings(settings.length, {
        key,
        value,
        help: "",
        type: Type.String,
        options: "",
        group: Group.S3,
        flag: Flag.PRIVATE,
      })
    }
  }

  const getSettingVal = (key: string) =>
    settings.find((i) => i.key === key)?.value ?? ""

  const refresh = async () => {
    const resp = await getSettings()
    handleResp<SettingItem[]>(resp, (data) => {
      setSettings(data)
      setLoaded(true)
      const legacyAK =
        data.find((i) => i.key === "s3_access_key_id")?.value?.trim() ?? ""
      const legacySK =
        data.find((i) => i.key === "s3_secret_access_key")?.value?.trim() ?? ""
      if (legacyAK !== "" || legacySK !== "") {
        setShowLegacy(true)
      }
    })
  }
  refresh()

  const bucketsParsed = createMemo(() =>
    parseJsonArraySettingDetailed<S3Bucket>(settings, "s3_buckets"),
  )
  const accessKeysParsed = createMemo(() =>
    parseJsonArraySettingDetailed<S3AccessKey>(settings, "s3_access_keys"),
  )
  const buckets = () => bucketsParsed().items
  const accessKeys = () => accessKeysParsed().items
  const legacyAK = createMemo(() => getSettingVal("s3_access_key_id"))
  const legacySK = createMemo(() => getSettingVal("s3_secret_access_key"))
  const availableBucketNames = createMemo(() =>
    buckets()
      .map((b) => b.name.trim())
      .filter((name) => name.length > 0),
  )

  const keyStatus = createMemo(() =>
    computeS3KeyStatus(accessKeys(), legacyAK(), legacySK()),
  )

  const [saveLoading, saveSettings] = useFetch((): PEmptyResp =>
    r.post("/admin/setting/save", getTarget(settings)),
  )

  const handleSave = async () => {
    if (!loaded()) {
      return
    }
    const validated = normalizeAndValidateS3Config(
      buckets(),
      accessKeys(),
      legacyAK(),
      legacySK(),
    )
    if (!validated.ok) {
      notify.error(t(validated.errorKey))
      return
    }
    upsertSetting("s3_buckets", JSON.stringify(validated.buckets))
    upsertSetting("s3_access_keys", JSON.stringify(validated.accessKeys))
    upsertSetting("s3_access_key_id", validated.legacyAK)
    upsertSetting("s3_secret_access_key", validated.legacySK)

    const resp = await saveSettings()
    handleResp(resp, async () => {
      notify.success(t("global.save_success"))
      handleRespWithoutAuthAndNotify(
        (await r.get("/public/settings")) as Resp<Record<string, string>>,
        renewSettings,
      )
    })
  }

  return (
    <VStack w="$full" alignItems="stretch" spacing="$4">
      <HStack
        w="$full"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap="$3"
      >
        <HStack spacing="$2" flexWrap="wrap" alignItems="center">
          <Heading size="xl">{t("manage.sidemenu.s3")}</Heading>
          <Badge colorScheme="info" variant="subtle">
            {t("settings.s3_buckets_count")}: {buckets().length}
          </Badge>
          <Switch
            fallback={
              <Badge colorScheme="warning" variant="subtle">
                {t("settings.s3_access_keys_open_mode")}
              </Badge>
            }
          >
            <Match when={accessKeysParsed().invalid}>
              <Badge colorScheme="danger" variant="subtle">
                {t("settings.s3_access_keys_invalid_config")}
              </Badge>
            </Match>
            <Match when={keyStatus().activeCount > 0}>
              <Badge colorScheme="success" variant="subtle">
                {t("settings.s3_access_keys_count")}: {keyStatus().activeCount}
              </Badge>
            </Match>
            <Match when={keyStatus().hasConfiguredKeys}>
              <Badge colorScheme="danger" variant="subtle">
                {t("settings.s3_access_keys_all_disabled")}
              </Badge>
            </Match>
          </Switch>
        </HStack>

        <HStack spacing="$2">
          <Button
            colorScheme="accent"
            variant="subtle"
            onClick={refresh}
            loading={settingsLoading()}
          >
            {t("global.refresh")}
          </Button>
          <Button
            loading={saveLoading()}
            disabled={settingsLoading() || !loaded()}
            onClick={handleSave}
          >
            {t("global.save")}
          </Button>
        </HStack>
      </HStack>

      <Alert status="info" rounded="$lg">
        <AlertIcon mr="$2_5" />
        <AlertDescription fontSize="$sm">
          {t("settings.s3_hot_reload_notice")}
        </AlertDescription>
      </Alert>

      <Show when={accessKeysParsed().invalid || bucketsParsed().invalid}>
        <Alert status="danger" rounded="$lg">
          <AlertIcon mr="$2_5" />
          <AlertDescription fontSize="$sm">
            {t("settings.s3_config_invalid_json_notice")}
          </AlertDescription>
        </Alert>
      </Show>

      <S3Buckets
        buckets={buckets()}
        onChange={(next) => upsertSetting("s3_buckets", JSON.stringify(next))}
      />

      <S3AccessKeys
        accessKeys={accessKeys()}
        availableBuckets={availableBucketNames()}
        onChange={(next) =>
          upsertSetting("s3_access_keys", JSON.stringify(next))
        }
      />

      <Box
        w="$full"
        bg={sectionBg()}
        borderWidth="1px"
        borderColor={borderColor()}
        rounded="$xl"
        p="$4"
      >
        <VStack alignItems="stretch" spacing="$3" w="$full">
          <HStack
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
            gap="$2"
          >
            <VStack alignItems="start" spacing="$0_5">
              <Heading size="sm">{t("settings.s3_legacy_key_title")}</Heading>
              <Text fontSize="$xs" color="$neutral11">
                {t("settings.s3_legacy_key_desc")}
              </Text>
            </VStack>
            <Button
              size="xs"
              variant="subtle"
              colorScheme="neutral"
              onClick={() => setShowLegacy((prev) => !prev)}
            >
              {showLegacy()
                ? t("settings.s3_secret_hide")
                : t("settings.s3_secret_show")}
            </Button>
          </HStack>

          <Show when={showLegacy()}>
            <S3CredentialFields
              idPrefix="s3-legacy"
              accessKeyId={legacyAK()}
              secretAccessKey={legacySK()}
              showSecret={showLegacySecret()}
              onToggleSecret={() => setShowLegacySecret((prev) => !prev)}
              onAccessKeyIdChange={(val) =>
                upsertSetting("s3_access_key_id", val)
              }
              onSecretAccessKeyChange={(val) =>
                upsertSetting("s3_secret_access_key", val)
              }
            />

            <HStack spacing="$2">
              <Button
                size="xs"
                variant="subtle"
                onClick={() => {
                  const pair = generateS3Credentials()
                  upsertSetting("s3_access_key_id", pair.access_key_id)
                  upsertSetting("s3_secret_access_key", pair.secret_access_key)
                  setShowLegacySecret(true)
                }}
              >
                {t("settings.s3_generate")}
              </Button>
              <Show when={legacyAK() !== "" || legacySK() !== ""}>
                <Button
                  size="xs"
                  variant="subtle"
                  colorScheme="danger"
                  onClick={() => {
                    upsertSetting("s3_access_key_id", "")
                    upsertSetting("s3_secret_access_key", "")
                  }}
                >
                  {t("settings.s3_legacy_key_clear")}
                </Button>
              </Show>
            </HStack>
          </Show>
        </VStack>
      </Box>
    </VStack>
  )
}

export default S3Settings
