import {
  Collapsible,
  Heading,
  HStack,
  Link,
  Separator,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Fragment } from "react";
import CompetitorLink from "./CompetitorLink";
import MainEventWinners from "./MainEventWinners";
import { getT } from "@/lib/i18n/get18n";
import { getCompetitionRecords } from "@/lib/wca/competitions/getCompetitionRecords";
import { getPodiums } from "@/lib/wca/competitions/getPodiums";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import OpenapiError from "@/components/ui/openapiError";

export default async function CompetitionHighlights({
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
    <Stack gap="4">
      <Separator />
      <Collapsible.Root defaultOpen>
        <HStack gap="4" flexWrap="wrap">
          <Heading as="h3" size="sm">
            {t("competitions.competition_info.highlights")}
          </Heading>
          <Collapsible.Trigger asChild>
            <Link as="button" type="button">
              <Collapsible.Indicator as="span" _closed={{ display: "none" }}>
                {t("competitions.competition_info.hide_highlights")}
              </Collapsible.Indicator>
              <Collapsible.Indicator as="span" _open={{ display: "none" }}>
                {t(
                  "competitions.competition_info.click_to_display_highlights_html",
                  { link_here: t("common.here") },
                )}
              </Collapsible.Indicator>
            </Link>
          </Collapsible.Trigger>
        </HStack>
        <Collapsible.Content>
          <Stack gap="4" pt="4">
            {records.data.map(({ code, holders }) => (
              <Text key={code}>
                {t(
                  `competitions.competition_info.records.${code.toLowerCase()}`,
                )}
                :{" "}
                {holders.map(({ wcaId, name, results }, index) => {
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
                    <Fragment key={wcaId}>
                      {index > 0 && "; "}
                      <CompetitorLink name={name} wcaId={wcaId} />{" "}
                      {listFormat.format(descriptions)}
                    </Fragment>
                  );
                })}
                .
              </Text>
            ))}
            {mainEventId && (
              <MainEventWinners
                podium={podium}
                eventId={mainEventId}
                t={t}
                listFormat={listFormat}
              />
            )}
          </Stack>
        </Collapsible.Content>
      </Collapsible.Root>
    </Stack>
  );
}
