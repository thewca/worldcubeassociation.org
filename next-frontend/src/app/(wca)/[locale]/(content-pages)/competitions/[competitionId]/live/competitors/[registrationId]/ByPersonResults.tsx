"use client";

import { Heading, Link, Table } from "@chakra-ui/react";
import RoundLink from "@/components/live/RoundLink";
import { route } from "nextjs-routes";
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
import { getRoundName } from "@/lib/wca/live/getRoundName";
import { Fragment } from "react";
import events from "@/lib/wca/data/events";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";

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

  return (
    <Table.Root mb="10" size="sm">
      <LiveTableHeader format={formats.byId[rounds[0].format]} byPerson t={t} />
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
            <Table.Row key={wcifId}>
              <Table.Cell>
                <Link asChild>
                  <RoundLink
                    roundId={wcifId}
                    href={route({
                      pathname:
                        "/competitions/[competitionId]/live/rounds/[roundId]",
                      query: { competitionId, roundId: wcifId },
                    })}
                  >
                    {roundName}
                  </RoundLink>
                </Link>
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
  );
}
