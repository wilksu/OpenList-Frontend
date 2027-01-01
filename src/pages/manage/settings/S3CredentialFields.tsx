import {
  Button,
  FormControl,
  FormLabel,
  HStack,
  Input,
  SimpleGrid,
} from "@hope-ui/solid"
import { useT, useUtil } from "~/hooks"

type Props = {
  idPrefix: string
  accessKeyId: string
  secretAccessKey: string
  showSecret: boolean
  required?: boolean
  secretRequired?: boolean
  onToggleSecret: () => void
  onAccessKeyIdChange: (val: string) => void
  onSecretAccessKeyChange: (val: string) => void
}

export const S3CredentialFields = (props: Props) => {
  const t = useT()
  const { copy } = useUtil()

  return (
    <SimpleGrid columns={{ "@initial": 1, "@md": 2 }} gap="$3">
      <FormControl
        display="flex"
        flexDirection="column"
        required={props.required}
      >
        <FormLabel for={`${props.idPrefix}-ak`} fontSize="$sm" mb="$1">
          {t("settings.s3_access_key_id")}
        </FormLabel>
        <HStack spacing="$1">
          <Input
            id={`${props.idPrefix}-ak`}
            size="sm"
            fontFamily="monospace"
            value={props.accessKeyId}
            onInput={(e) => props.onAccessKeyIdChange(e.currentTarget.value)}
          />
          <Button
            size="sm"
            variant="subtle"
            colorScheme="neutral"
            flexShrink={0}
            onClick={() => copy(props.accessKeyId)}
          >
            {t("global.copy")}
          </Button>
        </HStack>
      </FormControl>

      <FormControl
        display="flex"
        flexDirection="column"
        required={props.secretRequired ?? props.required}
      >
        <FormLabel for={`${props.idPrefix}-sk`} fontSize="$sm" mb="$1">
          {t("settings.s3_secret_access_key")}
        </FormLabel>
        <HStack spacing="$1">
          <Input
            id={`${props.idPrefix}-sk`}
            size="sm"
            fontFamily="monospace"
            type={props.showSecret ? "text" : "password"}
            value={props.secretAccessKey}
            onInput={(e) =>
              props.onSecretAccessKeyChange(e.currentTarget.value)
            }
          />
          <Button
            size="sm"
            variant="subtle"
            colorScheme="neutral"
            flexShrink={0}
            onClick={() => props.onToggleSecret()}
          >
            {props.showSecret
              ? t("settings.s3_secret_hide")
              : t("settings.s3_secret_show")}
          </Button>
          <Button
            size="sm"
            variant="subtle"
            colorScheme="neutral"
            flexShrink={0}
            onClick={() => copy(props.secretAccessKey)}
          >
            {t("global.copy")}
          </Button>
        </HStack>
      </FormControl>
    </SimpleGrid>
  )
}
