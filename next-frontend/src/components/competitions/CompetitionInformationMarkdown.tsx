import { Card } from "@chakra-ui/react";
import { ChakraMarkdown } from "@/components/Markdown";
import { resolveLegacyCustomTabLink } from "@/lib/wca/competitions/legacyCustomTabLinks";
import type { components } from "@/types/openapi";

export default function CompetitionInformationMarkdown({
  competitionInfo,
}: {
  competitionInfo: Pick<
    components["schemas"]["V1CompetitionInfo"],
    "id" | "tabs" | "information"
  >;
}) {
  return (
    <ChakraMarkdown
      paragraphAs={Card.Description}
      imageProps={{ maxW: { base: "full", md: "sm" } }}
      listProps={{ textStyle: "body" }}
      textStyle="body"
      linkProps={{ fontSize: "inherit" }}
      transformLinkHref={(href) =>
        resolveLegacyCustomTabLink(href, competitionInfo)
      }
    >
      {competitionInfo.information}
    </ChakraMarkdown>
  );
}
