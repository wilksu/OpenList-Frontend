import {
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  SimpleGrid,
  Switch as HopeSwitch,
  Text,
  VStack,
  useColorModeValue,
} from "@hope-ui/solid"
import { createEffect, createMemo, createSignal, For, Show } from "solid-js"
import { useT } from "~/hooks"
import { S3CredentialFields } from "./S3CredentialFields"
import { generateS3Credentials, S3AccessKey } from "./s3_utils"

type Props = {
  index: number
  item: S3AccessKey
  availableBuckets: string[]
  onChange: (val: S3AccessKey) => void
  onDelete: () => void
}

export const S3AccessKeyItem = (props: Props) => {
  const t = useT()
  // Key secret visibility by access_key_id so deleting a revealed row never
  // exposes the next row's secret when Solid's <Index> shifts elements down.
  const [revealedAk, setRevealedAk] = createSignal<string | null>(null)
  const showSecret = () =>
    revealedAk() !== null && revealedAk() === props.item.access_key_id

  const [rateText, setRateText] = createSignal(
    String(props.item.rate_limit ?? 0),
  )
  createEffect(() => {
    const incoming = props.item.rate_limit ?? 0
    const parsed = Number(rateText())
    if (rateText().trim() === "" && incoming === 0) return
    if (!Number.isFinite(parsed) || parsed !== incoming) {
      setRateText(String(incoming))
    }
  })

  const cardBg = useColorModeValue("$neutral1", "$neutral3")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const chipBg = useColorModeValue("$neutral2", "$neutral4")

  const availableSet = createMemo(
    () =>
      new Set(
        props.availableBuckets.map((b) => b.trim()).filter((b) => b.length > 0),
      ),
  )
  const selectedBuckets = createMemo(() => props.item.buckets ?? [])
  const bucketOptions = createMemo(() => {
    const merged = new Set<string>(availableSet())
    for (const b of selectedBuckets()) {
      const trimmed = b.trim()
      if (trimmed) merged.add(trimmed)
    }
    return Array.from(merged)
  })

  const bucketScopeLabel = createMemo(() => {
    const count = selectedBuckets().length
    if (count === 0) return t("settings.s3_access_keys_all_buckets")
    const unit =
      count === 1
        ? t("settings.s3_bucket_singular")
        : t("settings.s3_buckets_count")
    return `${count} ${unit}`
  })

  const toggleBucket = (bucketName: string, checked: boolean) => {
    const current = new Set(selectedBuckets())
    if (checked) {
      current.add(bucketName)
    } else {
      current.delete(bucketName)
    }
    props.onChange({
      ...props.item,
      buckets: Array.from(current),
    })
  }

  const regenerate = () => {
    const pair = generateS3Credentials()
    props.onChange({
      ...props.item,
      access_key_id: pair.access_key_id,
      secret_access_key: pair.secret_access_key,
    })
    setRevealedAk(pair.access_key_id)
  }

  const idPrefix = () => `s3-ak-${props.index}`

  return (
    <Box
      w="$full"
      bg={cardBg()}
      borderWidth="1px"
      borderColor={borderColor()}
      rounded="$lg"
      p="$4"
      opacity={props.item.disabled ? 0.72 : 1}
    >
      <VStack alignItems="stretch" spacing="$3" w="$full">
        <HStack
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap="$2"
        >
          <HStack spacing="$2" flexWrap="wrap" alignItems="center">
            <Text fontWeight="$semibold" fontSize="$md">
              {props.item.name.trim() || `#${props.index + 1}`}
            </Text>
            <Badge
              colorScheme={props.item.read_only ? "warning" : "success"}
              variant="subtle"
            >
              {props.item.read_only
                ? t("settings.s3_access_keys_read_only")
                : t("settings.s3_access_keys_read_write")}
            </Badge>
            <Badge colorScheme="info" variant="subtle">
              {bucketScopeLabel()}
            </Badge>
            <Show when={(props.item.rate_limit ?? 0) > 0}>
              <Badge colorScheme="accent" variant="subtle">
                {props.item.rate_limit} req/s
              </Badge>
            </Show>
            <Show when={props.item.disabled}>
              <Badge colorScheme="danger" variant="solid">
                {t("settings.s3_access_keys_disabled")}
              </Badge>
            </Show>
          </HStack>

          <HStack spacing="$2">
            <Button
              size="xs"
              colorScheme="neutral"
              variant="subtle"
              onClick={regenerate}
            >
              {t("settings.s3_access_keys_regenerate")}
            </Button>
            <Button
              size="xs"
              colorScheme="danger"
              variant="subtle"
              onClick={() => props.onDelete()}
            >
              {t("global.delete")}
            </Button>
          </HStack>
        </HStack>

        <SimpleGrid columns={{ "@initial": 1, "@md": 2 }} gap="$3">
          <FormControl display="flex" flexDirection="column">
            <FormLabel for={`${idPrefix()}-name`} fontSize="$sm" mb="$1">
              {t("settings.s3_access_keys_name")}
            </FormLabel>
            <Input
              id={`${idPrefix()}-name`}
              size="sm"
              placeholder={t("settings.s3_access_keys_name_placeholder")}
              value={props.item.name}
              onInput={(e) =>
                props.onChange({
                  ...props.item,
                  name: e.currentTarget.value,
                })
              }
            />
          </FormControl>

          <FormControl display="flex" flexDirection="column">
            <FormLabel for={`${idPrefix()}-rate`} fontSize="$sm" mb="$1">
              {t("settings.s3_access_keys_rate_limit")}
            </FormLabel>
            <Input
              id={`${idPrefix()}-rate`}
              size="sm"
              type="number"
              min="0"
              step="any"
              value={rateText()}
              onInput={(e) => {
                const raw = e.currentTarget.value
                setRateText(raw)
                if (raw.trim() === "") {
                  props.onChange({ ...props.item, rate_limit: 0 })
                  return
                }
                const parsed = Number(raw)
                if (Number.isFinite(parsed) && parsed >= 0) {
                  props.onChange({ ...props.item, rate_limit: parsed })
                }
              }}
              onBlur={() => {
                const raw = rateText().trim()
                const parsed = raw === "" ? 0 : Number(raw)
                const safe = Number.isFinite(parsed) && parsed > 0 ? parsed : 0
                setRateText(String(safe))
                props.onChange({ ...props.item, rate_limit: safe })
              }}
            />
            <FormHelperText fontSize="$xs">
              {t("settings.s3_access_keys_rate_limit_tips")}
            </FormHelperText>
          </FormControl>
        </SimpleGrid>

        <S3CredentialFields
          idPrefix={idPrefix()}
          accessKeyId={props.item.access_key_id}
          secretAccessKey={props.item.secret_access_key}
          showSecret={showSecret()}
          required
          secretRequired={!props.item.disabled}
          onToggleSecret={() =>
            setRevealedAk(showSecret() ? null : props.item.access_key_id)
          }
          onAccessKeyIdChange={(val) => {
            if (showSecret()) setRevealedAk(val)
            props.onChange({ ...props.item, access_key_id: val })
          }}
          onSecretAccessKeyChange={(val) =>
            props.onChange({ ...props.item, secret_access_key: val })
          }
        />

        <Flex wrap="wrap" gap="$5" pt="$1" alignItems="center">
          <HStack spacing="$2" alignItems="center">
            <HopeSwitch
              id={`${idPrefix()}-ro`}
              checked={!!props.item.read_only}
              onChange={(e: { currentTarget: HTMLInputElement }) =>
                props.onChange({
                  ...props.item,
                  read_only: !!e.currentTarget?.checked,
                })
              }
            />
            <FormLabel for={`${idPrefix()}-ro`} mb="0" fontSize="$sm">
              {t("settings.s3_access_keys_read_only")}
            </FormLabel>
          </HStack>

          <HStack spacing="$2" alignItems="center">
            <HopeSwitch
              id={`${idPrefix()}-disabled`}
              checked={!!props.item.disabled}
              onChange={(e: { currentTarget: HTMLInputElement }) =>
                props.onChange({
                  ...props.item,
                  disabled: !!e.currentTarget?.checked,
                })
              }
            />
            <FormLabel for={`${idPrefix()}-disabled`} mb="0" fontSize="$sm">
              {t("settings.s3_access_keys_disabled")}
            </FormLabel>
          </HStack>
        </Flex>

        <FormControl display="flex" flexDirection="column">
          <FormLabel fontSize="$sm" mb="$1">
            {t("settings.s3_access_keys_allowed_buckets")}
          </FormLabel>
          <Show
            when={bucketOptions().length > 0}
            fallback={
              <Text fontSize="$xs" color="$neutral11">
                {t("settings.s3_access_keys_no_buckets_hint")}
              </Text>
            }
          >
            <Flex wrap="wrap" gap="$2">
              <For each={bucketOptions()}>
                {(bucketName) => {
                  const isChecked = () => selectedBuckets().includes(bucketName)
                  const isMissing = () => !availableSet().has(bucketName)
                  return (
                    <Box
                      bg={chipBg()}
                      borderWidth="1px"
                      borderColor={
                        isMissing()
                          ? "$warning8"
                          : isChecked()
                            ? "$accent8"
                            : borderColor()
                      }
                      rounded="$md"
                      px="$2_5"
                      py="$1"
                    >
                      <Checkbox
                        size="sm"
                        checked={isChecked()}
                        onChange={(e: { currentTarget: HTMLInputElement }) =>
                          toggleBucket(bucketName, !!e.currentTarget?.checked)
                        }
                      >
                        <HStack spacing="$1_5" alignItems="center">
                          <Text fontSize="$sm" fontFamily="monospace">
                            {bucketName}
                          </Text>
                          <Show when={isMissing()}>
                            <Badge
                              fontSize="$2xs"
                              colorScheme="warning"
                              variant="subtle"
                            >
                              {t("settings.s3_access_keys_missing_bucket")}
                            </Badge>
                          </Show>
                        </HStack>
                      </Checkbox>
                    </Box>
                  )
                }}
              </For>
            </Flex>
          </Show>
          <FormHelperText fontSize="$xs">
            {t("settings.s3_access_keys_allowed_buckets_tips")}
          </FormHelperText>
        </FormControl>
      </VStack>
    </Box>
  )
}
