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
import { S3Bucket, S3BucketItem } from "./S3BucketItem"

export type S3BucketsProps = {
  buckets: S3Bucket[]
  onChange: (buckets: S3Bucket[]) => void
}

const S3Buckets = (props: S3BucketsProps) => {
  const t = useT()
  const sectionBg = useColorModeValue("$neutral2", "$neutral2")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const emptyBg = useColorModeValue("$neutral1", "$neutral3")

  const addBucket = () => {
    props.onChange([...props.buckets, { name: "", path: "" }])
  }

  const updateBucket = (idx: number, val: S3Bucket) => {
    props.onChange(props.buckets.map((b, i) => (i === idx ? val : b)))
  }

  const deleteBucket = (idx: number) => {
    props.onChange(props.buckets.filter((_, i) => i !== idx))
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
              <Heading size="lg">{t("settings.s3_buckets")}</Heading>
              <Badge colorScheme="info" rounded="$full" px="$2">
                {props.buckets.length}
              </Badge>
            </HStack>
            <Text fontSize="$sm" color="$neutral11">
              {t("settings.s3_buckets_desc")}
            </Text>
          </VStack>
          <Button size="sm" onClick={addBucket}>
            + {t("settings.s3_buckets_add")}
          </Button>
        </HStack>

        <Show
          when={props.buckets.length > 0}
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
                {t("settings.s3_buckets_empty_hint")}
              </Text>
            </Box>
          }
        >
          <VStack alignItems="stretch" spacing="$2" w="$full">
            <Index each={props.buckets}>
              {(item, idx) => (
                <S3BucketItem
                  index={idx}
                  bucket={item()}
                  onChange={(val) => updateBucket(idx, val)}
                  onDelete={() => deleteBucket(idx)}
                />
              )}
            </Index>
          </VStack>
        </Show>
      </VStack>
    </Box>
  )
}

export default S3Buckets
