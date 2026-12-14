import { VStack } from "@chakra-ui/react";
import RoundOpenCheck from "@/components/live/RoundOpenCheck";
import { RoundInfoProvider } from "@/providers/RoundInfoProvider";
import RoundResults from "./RoundResults";

export default async function ResultPage({
  params,
}: {
  params: Promise<{ roundId: string; competitionId: string }>;
}) {
  const { roundId, competitionId } = await params;

  return (
    <VStack align="left">
      <RoundInfoProvider roundId={roundId}>
        <RoundOpenCheck>
          <RoundResults competitionId={competitionId} />
        </RoundOpenCheck>
      </RoundInfoProvider>
    </VStack>
  );
}
