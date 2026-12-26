import {
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  Text,
  VStack,
  useColorModeValue,
} from "@hope-ui/solid"
import { Index, Show } from "solid-js"
import { useT } from "~/hooks"
import { S3AccessKeyItem } from "./S3AccessKeyItem"
import { generateS3Credentials, S3AccessKey } from "./s3_utils"

export type S3AccessKeysProps = {
  accessKeys: S3AccessKey[]
  availableBuckets: string[]
  onChange: (keys: S3AccessKey[]) => void
}

const S3AccessKeys = (props: S3AccessKeysProps) => {
  const t = useT()
  const sectionBg = useColorModeValue("$neutral2", "$neutral2")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const emptyBg = useColorModeValue("$neutral1", "$neutral3")

  const activeCount = () =>
    props.accessKeys.filter(
      (k) =>
        !k.disabled &&
        k.access_key_id.trim() !== "" &&
        k.secret_access_key.trim() !== "",
    ).length

  const addKey = () => {
    const pair = generateS3Credentials()
    const nextIndex = props.accessKeys.length + 1
    props.onChange([
      ...props.accessKeys,
      {
        name: `key-${nextIndex}`,
        access_key_id: pair.access_key_id,
        secret_access_key: pair.secret_access_key,
        buckets: [],
        read_only: false,
        rate_limit: 0,
        disabled: false,
      },
    ])
  }

  const updateKey = (idx: number, val: S3AccessKey) => {
    props.onChange(props.accessKeys.map((k, i) => (i === idx ? val : k)))
  }

  const deleteKey = (idx: number) => {
    props.onChange(props.accessKeys.filter((_, i) => i !== idx))
  }

  return (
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
          alignItems="flex-start"
          flexWrap="wrap"
          gap="$2"
        >
          <VStack alignItems="start" spacing="$1">
            <HStack spacing="$2" alignItems="center">
              <Heading size="lg">{t("settings.s3_access_keys")}</Heading>
              <Badge colorScheme="success" rounded="$full" px="$2">
                {activeCount()} / {props.accessKeys.length}
              </Badge>
            </HStack>
            <Text fontSize="$sm" color="$neutral11">
              {t("settings.s3_access_keys_desc")}
            </Text>
          </VStack>
          <Button size="sm" onClick={addKey}>
            + {t("settings.s3_access_keys_add")}
          </Button>
        </HStack>

        <Show
          when={props.accessKeys.length > 0}
          fallback={
            <Box
              w="$full"
              bg={emptyBg()}
              borderWidth="1px"
              borderStyle="dashed"
              borderColor={borderColor()}
              rounded="$lg"
              p="$4"
            >
              <Text fontSize="$sm" color="$neutral11">
                {t("settings.s3_access_keys_empty_hint")}
              </Text>
            </Box>
          }
        >
          <VStack alignItems="stretch" spacing="$3" w="$full">
            <Index each={props.accessKeys}>
              {(item, idx) => (
                <S3AccessKeyItem
                  index={idx}
                  item={item()}
                  availableBuckets={props.availableBuckets}
                  onChange={(val) => updateKey(idx, val)}
                  onDelete={() => deleteKey(idx)}
                />
              )}
            </Index>
          </VStack>
        </Show>
      </VStack>
    </Box>
  )
}

export default S3AccessKeys
