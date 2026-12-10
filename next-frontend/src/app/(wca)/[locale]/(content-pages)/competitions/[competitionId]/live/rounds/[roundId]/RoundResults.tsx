"use client";

import LiveUpdatingResultsTable from "@/components/live/LiveUpdatingResultsTable";
import { usePermissionsQuery } from "@/lib/hooks/usePermissionsQuery";
import { useT } from "@/lib/i18n/useI18n";
import events from "@/lib/wca/data/events";
import { useRoundName } from "@/lib/wca/live/getRoundName";
import { parseActivityCode } from "@/lib/wca/wcif/rounds";
import { LiveResultProvider } from "@/providers/LiveResultProvider";
import { useRoundInfo } from "@/providers/RoundInfoProvider";

export default function RoundResults({
  competitionId,
}: {
  competitionId: string;
}) {
  const { t } = useT();
  const { id, linkedRounds } = useRoundInfo();
  const roundName = useRoundName();
  const { data: permissions } = usePermissionsQuery();

  const eventName = events.byId[parseActivityCode(id).eventId].name;
  const otherRoundIds = linkedRounds?.filter((wcifId) => wcifId !== id) ?? [];

  return (
    <LiveResultProvider
      roundIds={[id, ...otherRoundIds]}
      competitionId={competitionId}
    >
      <LiveUpdatingResultsTable
        competitionId={competitionId}
        title={
          linkedRounds
            ? `${eventName} - ${t("competitions.live.combined_title")}`
            : roundName
        }
        isLinkedRound={Boolean(linkedRounds)}
        canManage={permissions?.canScoretakeCompetition(competitionId)}
      />
    </LiveResultProvider>
  );
}
