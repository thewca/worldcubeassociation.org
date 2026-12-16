"use client";

import LiveUpdatingResultsTable from "@/components/live/LiveUpdatingResultsTable";
import { useRoundName } from "@/lib/wca/live/getRoundName";
import { PageHeader } from "@/components/competitions/PageContent";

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
      <PageHeader title={roundName} />
      <LiveUpdatingResultsTable
        competitionId={competitionId}
        title={roundName}
        canManage={canManage}
      />
    </>
  );
}
