import { Avatar, Box, HStack, Text, VStack } from "@chakra-ui/react";
import WcaFlag from "@/components/WcaFlag";
import type { components } from "@/types/openapi";
import type { TFunction } from "i18next";
import { toAvatarName } from "@/lib/utils";

type SearchResult = components["schemas"]["SearchResult"];

export default function SearchResultContent({
  result,
  t,
}: {
  result: SearchResult;
  t: TFunction;
}) {
  switch (result.class) {
    case "competition":
      return (
        <VStack align="start" gap={0}>
          <Text textStyle="bodyEmphasis" overflowWrap="anywhere">
            {result.name}
          </Text>
          <HStack gap={1} fontSize="sm">
            {result.country_iso2 && (
              <WcaFlag code={result.country_iso2} size="md" />
            )}
            <Text overflowWrap="anywhere">{`${result.city} (${result.id})`}</Text>
          </HStack>
        </VStack>
      );
    case "person":
      return (
        <HStack gap={2}>
          <Avatar.Root size="xs">
            <Avatar.Fallback name={toAvatarName(result.name)} />
            {result.avatar && !result.avatar.is_default && (
              <Avatar.Image
                src={result.avatar.thumb_url ?? result.avatar.url}
              />
            )}
          </Avatar.Root>
          <VStack align="start" gap={0}>
            <Text textStyle="bodyEmphasis" overflowWrap="anywhere">
              {result.name}
            </Text>
            {result.wca_id && <Text fontSize="sm">{result.wca_id}</Text>}
          </VStack>
        </HStack>
      );
    case "regulation":
      return (
        // The HTML is injected, so its inner tags can't take `overflowWrap`. `minW={0}` lets these
        //   flex items shrink instead, and the preflight's `break-word` wraps long words inside.
        <HStack gap={1} minW={0}>
          <Text textStyle="bodyEmphasis">{result.id}:</Text>
          <Box
            minW={0}
            // Regulation content is trusted, sanitized WCA content.
            dangerouslySetInnerHTML={{ __html: result.content_html ?? "" }}
          />
        </HStack>
      );
    case "incident":
      return (
        <Text overflowWrap="anywhere">
          <Text as="span" textStyle="bodyEmphasis">
            {t("incidents_log.incident")}
          </Text>
          {` ${result.title}`}
        </Text>
      );
  }
}
