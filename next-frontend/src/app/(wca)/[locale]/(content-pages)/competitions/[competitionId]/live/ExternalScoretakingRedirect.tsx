import { Alert, Link as ChakraLink } from "@chakra-ui/react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { route } from "nextjs-routes";
import { getExternalLiveUrl } from "@/lib/wca/live/getExternalLiveUrl";
import { getT } from "@/lib/i18n/get18n";
import type { components } from "@/types/openapi";
import TransWithLinks from "@/components/TransWithLinks";

export default async function ExternalScoretakingRedirect({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const isWcaLive = competitionInfo.scoretaking_software === "wca_live";
  if (isWcaLive) {
    const externalUrl = `https://live.worldcubeassociation.org/link/competitions/${competitionInfo.id}`;
    const response = await fetch(externalUrl, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(2000),
    }).catch(() => undefined);
    // Only a confirmed 404 means the competition hasn't been imported yet.
    if (response?.status !== 404) redirect(externalUrl);
  } else {
    const externalUrl = getExternalLiveUrl(competitionInfo);
    if (externalUrl) redirect(externalUrl);
  }

  const { t } = await getT();
  const href = route({
    pathname: "/competitions/[competitionId]",
    query: { competitionId: competitionInfo.id },
  });
  return (
    <Alert.Root status="info">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>
          <ChakraLink asChild>
            <Link href={href}>{competitionInfo.name}</Link>
          </ChakraLink>
        </Alert.Title>
        <Alert.Description>
          {isWcaLive ? (
            t("competitions.live.not_available_yet")
          ) : (
            <TransWithLinks
              i18nKey="competitions.live.incompatible.external_html"
              values={{ url: href }}
            />
          )}
        </Alert.Description>
      </Alert.Content>
    </Alert.Root>
  );
}
