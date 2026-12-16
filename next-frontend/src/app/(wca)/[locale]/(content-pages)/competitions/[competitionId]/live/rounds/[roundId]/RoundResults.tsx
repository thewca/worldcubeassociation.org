"use client";

import LiveUpdatingResultsTable from "@/components/live/LiveUpdatingResultsTable";
import { useRoundName } from "@/lib/wca/live/getRoundName";
import { PageHeader } from "@/components/competitions/PageContent";
import { InfoTip } from "@/components/ui/toggle-tip";
import RoundLimits from "./admin/RoundLimits";

export default function RoundResults({
  competitionId,
  canManage,
}: {
  competitionId: string;
  canManage: boolean;
}) {
  const roundName = useRoundName();

  return (
    <>
      <PageHeader title={roundName}>
        <InfoTip>
          <RoundLimits />
        </InfoTip>
      </PageHeader>
      <LiveUpdatingResultsTable
        competitionId={competitionId}
        title={roundName}
        canManage={canManage}
      />
    </>
  );
}
