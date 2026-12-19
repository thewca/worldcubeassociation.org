"use client";
import React, { useState } from "react";
import { Card, Text, Table } from "@chakra-ui/react";
import useAPI from "@/lib/wca/useAPI";
import { useT } from "@/lib/i18n/useI18n";
import CompetitorTable from "@/components/competitions/CompetitorTable";
import PsychSheet from "@/components/competitions/PsychSheet";
import { FormEventSelector } from "@/components/EventSelector";
import Loading from "@/components/ui/loading";
import { useSession } from "@/auth.client";

interface CompetitorData {
  id: string;
  eventIds: string[];
  isLiveResultsView?: boolean;
  addOnTheSpotSlot?: React.ReactNode;
}

const TabCompetitors: React.FC<CompetitorData> = ({
  id,
  eventIds,
  isLiveResultsView = false,
  addOnTheSpotSlot,
}) => {
  const [psychSheetEvent, setPsychSheetEvent] = useState<string | null>(null);

  const api = useAPI();
  const { t } = useT();

  // Matched on the user id rather than the WCA ID, so newcomers see their own row too.
  const { data: session } = useSession();
  const loggedUserId = session?.user.wcaUserId ?? undefined;

  const {
    data: registrationsQuery,
    isPending,
    isError,
  } = api.useQuery("get", "/v1/competitions/{competitionId}/registrations", {
    params: { path: { competitionId: id } },
  });

  if (isError) {
    return <Text>{t("competitions.registration_v2.errors.-1001")}</Text>;
  }

  return (
    <Card.Root>
      <Card.Body>
        {addOnTheSpotSlot}
        <Card.Title>
          <FormEventSelector
            title={t("competitions.competition_info.events")}
            selectedEvents={psychSheetEvent ? [psychSheetEvent] : []}
            eventList={eventIds}
            onEventClick={setPsychSheetEvent}
            onClearClick={
              psychSheetEvent === null
                ? undefined
                : () => setPsychSheetEvent(null)
            }
          />
        </Card.Title>
        <Table.ScrollArea borderWidth="1px" maxW="full">
          {psychSheetEvent ? (
            // Remounting per event keeps one event's rows from ever being
            // rendered with another event's result formatting.
            <PsychSheet
              key={psychSheetEvent}
              competitionId={id}
              eventId={psychSheetEvent}
              t={t}
              loggedUserId={loggedUserId}
            />
          ) : isPending ? (
            <Loading />
          ) : (
            <CompetitorTable
              eventIds={eventIds}
              registrations={registrationsQuery}
              setPsychSheetEvent={setPsychSheetEvent}
              t={t}
              linkToLive={isLiveResultsView}
              competitionId={id}
              loggedUserId={loggedUserId}
            />
          )}
        </Table.ScrollArea>
      </Card.Body>
    </Card.Root>
  );
};

export default TabCompetitors;
