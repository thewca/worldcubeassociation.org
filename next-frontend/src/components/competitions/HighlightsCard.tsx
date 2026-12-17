import {
  Card,
  Heading,
  HStack,
  Link,
  List,
  Stack,
  Text,
} from "@chakra-ui/react";
import { route } from "nextjs-routes";
import type { TFunction } from "i18next";
import type { components } from "@/types/openapi";
import { getT } from "@/lib/i18n/get18n";
import { getCompetitionRecords } from "@/lib/wca/competitions/getCompetitionRecords";
import { getPodiums } from "@/lib/wca/competitions/getPodiums";
import formats from "@/lib/wca/data/formats";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import OpenapiError from "@/components/ui/openapiError";

function CompetitorLink({ name, wcaId }: { name: string; wcaId: string }) {
  return (
    <Link href={route({ pathname: "/persons/[wcaId]", query: { wcaId } })}>
      {name}
    </Link>
  );
}

function MainEventPodium({
  eventId,
  podium,
  t,
}: {
  eventId: string;
  podium?: components["schemas"]["V1CompetitionPodium"];
  t: TFunction;
}) {
  const eventName = t(`events.${eventId}`);
  if (!podium?.results.length) {
    return (
      <Text>
        {t("competitions.competition_info.no_winner", {
          event_name: eventName,
        })}
      </Text>
    );
  }

  const rankedByAverage = formats.byId[podium.format_id].sort_by === "average";
  return (
    <Stack>
      <Heading as="h4" size="sm">
        {eventName} ({t(`formats.short.${podium.format_id}`)})
      </Heading>
      <List.Root as="ol" variant="plain">
        {podium.results.map((result) => {
          const useAverage = rankedByAverage && result.average > 0;
          const score = formatAttemptResult(
            useAverage ? result.average : result.best,
            eventId,
          );
          return (
            <List.Item key={result.id} value={result.global_pos}>
              <HStack w="full">
                <Text>{result.global_pos}</Text>
                <CompetitorLink name={result.name} wcaId={result.wca_id} />
                {podium.ranking_mode !== "head_to_head" && (
                  <Text ms="auto" whiteSpace="nowrap">
                    {rankedByAverage && !useAverage && t("common.single")}{" "}
                    {score}
                  </Text>
                )}
              </HStack>
            </List.Item>
          );
        })}
      </List.Root>
    </Stack>
  );
}

export default async function HighlightsCard({
  competitionId,
  mainEventId,
}: {
  competitionId: string;
  mainEventId: string | null;
}) {
  const { t, lng } = await getT();
  const [podiums, records] = await Promise.all([
    mainEventId ? getPodiums(competitionId) : undefined,
    getCompetitionRecords(competitionId),
  ]);
  if (podiums?.error) return <OpenapiError t={t} response={podiums.response} />;
  if (!records.data) return <OpenapiError t={t} response={records.response} />;
  if (!mainEventId && !records.data.length) return null;

  const podium = podiums?.data.find((entry) => entry.event_id === mainEventId);
  const listFormat = new Intl.ListFormat(lng);
  return (
    <Card.Root>
      <Card.Body gap="4">
        <Card.Title textStyle="s4">
          {t("competitions.competition_info.highlights")}
        </Card.Title>
        {mainEventId && (
          <MainEventPodium podium={podium} eventId={mainEventId} t={t} />
        )}
        {records.data.map(({ code, holders }) => (
          <Stack key={code}>
            <Heading as="h4" size="sm">
              {t(`competitions.competition_info.records.${code.toLowerCase()}`)}
            </Heading>
            <List.Root variant="plain" gap="2">
              {holders.map(({ wcaId, name, results }) => {
                const descriptions = results.map((record) =>
                  t(
                    `competitions.competition_info.regional_${record.type}_record`,
                    {
                      event_name: t(`events.${record.event_id}`),
                      result: formatAttemptResult(
                        record.value,
                        record.event_id,
                      ),
                    },
                  ),
                );
                return (
                  <List.Item display="block" key={wcaId}>
                    <CompetitorLink name={name} wcaId={wcaId} />{" "}
                    {listFormat.format(descriptions)}
                  </List.Item>
                );
              })}
            </List.Root>
          </Stack>
        ))}
      </Card.Body>
    </Card.Root>
  );
}
