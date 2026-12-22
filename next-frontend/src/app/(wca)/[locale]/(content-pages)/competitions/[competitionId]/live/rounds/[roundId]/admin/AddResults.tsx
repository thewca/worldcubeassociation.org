import { SimpleGrid, GridItem, VStack } from "@chakra-ui/react";
import AttemptsForm from "@/components/live/AttemptsForm";
import LiveUpdatingResultsTable from "@/components/live/LiveUpdatingResultsTable";
import RoundNameHeader from "./RoundNameHeader";
import RoundLockedAlert from "./RoundLockedAlert";
import RoundLimits from "./RoundLimits";
import InsufficientCompetitorAlert from "./InsufficientCompetitorAlert";

export default async function AddResults({
  competitionId,
}: {
  competitionId: string;
}) {
  return (
    <>
      <RoundNameHeader />
      <RoundLockedAlert />
      <InsufficientCompetitorAlert />
      <SimpleGrid columns={{ base: 1, md: 16 }} gap={6}>
        <GridItem
          colSpan={{ base: 1, md: 4 }}
          position={{ base: "static", md: "sticky" }}
          top={4}
          alignSelf="start"
        >
          <VStack align="stretch" gap={4}>
            <AttemptsForm autoFocus />
            <RoundLimits />
          </VStack>
        </GridItem>

        <GridItem colSpan={{ base: 1, md: 12 }}>
          <LiveUpdatingResultsTable
            competitionId={competitionId}
            isAdminView
            canManage
            title=""
          />
        </GridItem>
      </SimpleGrid>
    </>
  );
}
