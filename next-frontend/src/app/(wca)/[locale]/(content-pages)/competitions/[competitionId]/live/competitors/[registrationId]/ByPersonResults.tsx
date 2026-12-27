"use client";

import { Heading, Link, Table, useBreakpointValue } from "@chakra-ui/react";
import {
  LiveAttemptsCells,
  LivePositionCell,
  LiveStatCells,
  LiveTableHeader,
} from "@/components/live/Cells";
import formats from "@/lib/wca/data/formats";
import { LiveResult, LiveRoundAdmin } from "@/types/live";
import { statColumnsForFormat } from "@/lib/live/statColumnsForFormat";
import { parseActivityCode } from "@/lib/wca/wcif/rounds";
import { useT } from "@/lib/i18n/useI18n";
import _ from "lodash";
import { route } from "nextjs-routes";
import { getRoundName } from "@/lib/wca/live/getRoundName";
import { Fragment, useState } from "react";
import events from "@/lib/wca/data/events";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";
import LiveResultsMobileModal from "@/components/live/LiveResultsMobileModal";

export default function ByPersonResults({
  competitionId,
  results,
}: {
  competitionId: string;
  results: LiveResult[];
}) {
  const { rounds } = useAllRoundsInfo();
  const resultsByEvent = _.groupBy(results, "event_id");

  return _.map(resultsByEvent, (eventResults, key) => {
    const eventRounds = rounds.filter(
      (r) => parseActivityCode(r.id).eventId == key,
    );
    return (
      <Fragment key={key}>
        <Heading textStyle="h3">{events.byId[key].name}</Heading>
        <ByPersonByRoundTable
          eventResults={eventResults}
          competitionId={competitionId}
          rounds={eventRounds}
        />
      </Fragment>
    );
  });
}

function ByPersonByRoundTable({
  eventResults: eventResults,
  competitionId,
  rounds,
}: {
  eventResults: LiveResult[];
  competitionId: string;
  rounds: LiveRoundAdmin[];
}) {
  const { t } = useT();
  const roundsByWcifId = _.keyBy(rounds, "id");

  const [selectedResult, setSelectedResult] = useState<LiveResult>();

  const isMobile = useBreakpointValue(
    { base: true, md: false },
    { fallback: "md" },
  );

  const selectedStats = selectedResult
    ? statColumnsForFormat(
        formats.byId[roundsByWcifId[selectedResult.round_wcif_id].format],
      )
    : [];

  return (
    <>
      <Table.Root mb="10" size="sm">
        <LiveTableHeader
          format={formats.byId[rounds[0].format]}
          byPerson
          t={t}
        />
        <Table.Body>
          {eventResults.map((result) => {
            const {
              round_wcif_id: wcifId,
              attempts,
              global_pos,
              registration_id,
            } = result;

            const { eventId } = parseActivityCode(wcifId);
            const round = roundsByWcifId[wcifId];

            const roundName = getRoundName(wcifId, t, rounds);

            const format = formats.byId[round.format];
            const stats = statColumnsForFormat(format);

            return (
              <Table.Row
                key={wcifId}
                onClick={() => isMobile && setSelectedResult(result)}
                cursor={isMobile ? "pointer" : undefined}
              >
                <Table.Cell>
                  {isMobile ? (
                    roundName
                  ) : (
                    <Link
                      href={`/competitions/${competitionId}/live/rounds/${wcifId}`}
                    >
                      {roundName}
                    </Link>
                  )}
                </Table.Cell>
                <LivePositionCell
                  position={global_pos}
                  advancingParams={result}
                />
                <LiveAttemptsCells
                  format={format}
                  attempts={attempts}
                  eventId={eventId}
                  competitorId={registration_id}
                />
                <LiveStatCells
                  stats={stats}
                  eventId={eventId}
                  result={result}
                  competitorId={registration_id}
                />
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
      {isMobile && (
        <LiveResultsMobileModal
          title={
            selectedResult && (
              <Link
                fontSize="inherit"
                fontWeight="inherit"
                href={route({
                  pathname:
                    "/competitions/[competitionId]/live/rounds/[roundId]",
                  query: {
                    competitionId,
                    roundId: selectedResult.round_wcif_id,
                  },
                })}
              >
                {getRoundName(selectedResult.round_wcif_id, t, rounds)}
              </Link>
            )
          }
          onClose={() => setSelectedResult(undefined)}
          results={selectedResult ? [selectedResult] : []}
          eventId={parseActivityCode(rounds[0].id).eventId}
          stats={selectedStats}
          t={t}
        />
      )}
    </>
  );
}
