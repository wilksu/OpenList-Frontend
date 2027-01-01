import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  Stack,
  useColorModeValue,
} from "@hope-ui/solid"
import { FolderChooseInput } from "~/components"
import { useT } from "~/hooks"
import { S3Bucket } from "./s3_utils"

export type { S3Bucket }

type Props = {
  index: number
  bucket: S3Bucket
  onChange: (val: S3Bucket) => void
  onDelete: () => void
}

export const S3BucketItem = (props: Props) => {
  const t = useT()
  const cardBg = useColorModeValue("$neutral1", "$neutral3")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const nameId = () => `s3-bucket-name-${props.index}`
  const pathId = () => `s3-bucket-path-${props.index}`

  return (
    <Box
      w="$full"
      bg={cardBg()}
      borderWidth="1px"
      borderColor={borderColor()}
      rounded="$lg"
      p="$3"
    >
      <Stack
        w="$full"
        direction={{ "@initial": "column", "@lg": "row" }}
        spacing="$3"
        alignItems={{ "@initial": "stretch", "@lg": "flex-end" }}
      >
        <FormControl
          w={{ "@initial": "$full", "@lg": "36%" }}
          display="flex"
          flexDirection="column"
          required
        >
          <FormLabel for={nameId()} fontSize="$sm" mb="$1">
            {t("global.name")}
          </FormLabel>
          <Input
            id={nameId()}
            size="sm"
            placeholder={t("settings.s3_buckets_name_placeholder")}
            value={props.bucket.name}
            onInput={(e) =>
              props.onChange({
                ...props.bucket,
                name: e.currentTarget.value,
              })
            }
          />
        </FormControl>

        <FormControl flex="1" display="flex" flexDirection="column" required>
          <FormLabel for={pathId()} fontSize="$sm" mb="$1">
            {t("metas.path")}
          </FormLabel>
          <FolderChooseInput
            id={pathId()}
            value={props.bucket.path}
            onlyFolder
            onChange={(val) =>
              props.onChange({
                ...props.bucket,
                path: val,
              })
            }
          />
        </FormControl>

        <Button
          size="sm"
          colorScheme="danger"
          variant="subtle"
          flexShrink={0}
          onClick={() => props.onDelete()}
        >
          {t("global.delete")}
        </Button>
      </Stack>
    </Box>
  )
}
