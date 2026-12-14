import { VStack } from "@chakra-ui/react";
import AddResults from "./AddResults";
import RoundOpenCheck from "@/components/live/RoundOpenCheck";
import ScoretakerCheck from "@/components/live/ScoretakerCheck";
import { LiveResultProvider } from "@/providers/LiveResultProvider";
import { LiveResultAdminProvider } from "@/providers/LiveResultAdminProvider";
import { RoundInfoProvider } from "@/providers/RoundInfoProvider";

export default async function ResultPage({
  params,
}: {
  params: Promise<{ roundId: string; competitionId: string }>;
}) {
  const { roundId, competitionId } = await params;

  return (
    <RoundInfoProvider roundId={roundId}>
      <RoundOpenCheck>
        <ScoretakerCheck competitionId={competitionId}>
          <VStack align="left">
            <LiveResultProvider
              roundIds={[roundId]}
              competitionId={competitionId}
              requiresFreshResults
            >
              <LiveResultAdminProvider competitionId={competitionId}>
                <AddResults competitionId={competitionId} />
              </LiveResultAdminProvider>
            </LiveResultProvider>
          </VStack>
        </ScoretakerCheck>
      </RoundOpenCheck>
    </RoundInfoProvider>
  );
}
