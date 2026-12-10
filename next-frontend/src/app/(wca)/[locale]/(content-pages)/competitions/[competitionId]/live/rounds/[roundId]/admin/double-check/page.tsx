import RoundDoubleCheck from "./RoundDoubleCheck";
import RoundOpenCheck from "@/components/live/RoundOpenCheck";
import ScoretakerCheck from "@/components/live/ScoretakerCheck";
import { LiveResultProvider } from "@/providers/LiveResultProvider";
import { RoundInfoProvider } from "@/providers/RoundInfoProvider";

export default async function DoubleCheckPage({
  params,
}: {
  params: Promise<{ roundId: string; competitionId: string }>;
}) {
  const { roundId, competitionId } = await params;

  return (
    <RoundInfoProvider roundId={roundId}>
      <RoundOpenCheck>
        <ScoretakerCheck competitionId={competitionId}>
          <LiveResultProvider
            roundIds={[roundId]}
            competitionId={competitionId}
            requiresFreshResults
          >
            <RoundDoubleCheck competitionId={competitionId} />
          </LiveResultProvider>
        </ScoretakerCheck>
      </RoundOpenCheck>
    </RoundInfoProvider>
  );
}
