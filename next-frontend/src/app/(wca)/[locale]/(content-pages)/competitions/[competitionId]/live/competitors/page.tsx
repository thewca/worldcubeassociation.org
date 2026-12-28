import CompetitorList from "@/components/competitions/CompetitorList";

export default async function LiveCompetitors({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;

  return <CompetitorList competitionId={competitionId} isLiveResultsView />;
}
