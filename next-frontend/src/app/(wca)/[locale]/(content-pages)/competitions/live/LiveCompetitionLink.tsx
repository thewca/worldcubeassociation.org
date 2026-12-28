import { HStack, Icon, Link as ChakraLink } from "@chakra-ui/react";
import Link from "next/link";
import { route } from "nextjs-routes";
import type { ComponentPropsWithRef } from "react";
import { LuExternalLink, LuGlobe } from "react-icons/lu";
import WcaFlag from "@/components/WcaFlag";
import { getExternalLiveUrl } from "@/lib/wca/live/getExternalLiveUrl";
import type { components } from "@/types/openapi";

type LiveCompetitionLinkProps = Omit<ComponentPropsWithRef<"a">, "href"> & {
  competition: components["schemas"]["CompetitionIndex"];
  flagSize?: ComponentPropsWithRef<typeof WcaFlag>["size"];
};

export default function LiveCompetitionLink({
  competition,
  flagSize,
  ...props
}: LiveCompetitionLinkProps) {
  const externalHref = getExternalLiveUrl({
    id: competition.id,
    scoretaking_software: competition.scoretaking_software,
    website: competition.external_website,
  });

  const content = (
    <HStack as="span" gap="2">
      {competition.country_iso2 ? (
        <WcaFlag
          code={competition.country_iso2}
          size={flagSize}
          flexShrink="0"
          aria-hidden
        />
      ) : (
        <Icon size={flagSize} flexShrink="0" aria-hidden asChild>
          <LuGlobe />
        </Icon>
      )}
      {competition.name}
      {externalHref && (
        <Icon size="xs" flexShrink="0" aria-hidden asChild>
          <LuExternalLink />
        </Icon>
      )}
    </HStack>
  );

  if (externalHref) {
    return (
      <ChakraLink
        {...props}
        href={externalHref}
        target="_blank"
        rel="noopener noreferrer"
        unstyled
      >
        {content}
      </ChakraLink>
    );
  }

  const href = route({
    pathname:
      competition.scoretaking_software === "internal"
        ? "/competitions/[competitionId]/live"
        : "/competitions/[competitionId]",
    query: { competitionId: competition.id },
  });
  return (
    <Link {...props} href={href} prefetch={false}>
      {content}
    </Link>
  );
}
