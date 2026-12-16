"use client";

import {
  GridItem,
  Heading,
  SimpleGrid,
  Pagination,
  IconButton,
  Progress,
  Stack,
  VStack,
} from "@chakra-ui/react";
import Loading from "@/components/ui/loading";
import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { LiveResult } from "@/types/live";
import AttemptsForm from "@/components/live/AttemptsForm";
import { useResultsAdmin } from "@/providers/LiveResultAdminProvider";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { useRoundName } from "@/lib/wca/live/getRoundName";
import DoubleCheckInfo from "./DoubleCheckInfo";

export default function DoubleCheck({ results }: { results: LiveResult[] }) {
  const roundName = useRoundName();

  const [currentIndex, setCurrentIndex] = useState(0);

  const { isPending, handleRegistrationIdChange } = useResultsAdmin();

  const onPageChange = (details: { page: number }) => {
    const newIndex = details.page - 1; // Chakra's page is 1-indexed
    handleRegistrationIdChange(results[newIndex].registration_id);
    setCurrentIndex(newIndex);
  };

  useHotkeys("left", () => {
    if (currentIndex > 0) onPageChange({ page: currentIndex });
  });

  useHotkeys("right", () => {
    if (currentIndex < results.length - 1)
      onPageChange({ page: currentIndex + 2 });
  });

  return (
    <Pagination.Root
      count={results.length}
      pageSize={1}
      page={currentIndex + 1}
      onPageChange={onPageChange}
    >
      <Stack gap="6">
        <Progress.Root value={currentIndex + 1} max={results.length} size="lg">
          <Progress.Track>
            <Progress.Range />
          </Progress.Track>
        </Progress.Root>
        <SimpleGrid columns={16} gap="6">
          <GridItem
            colSpan={1}
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            <Pagination.PrevTrigger asChild>
              <IconButton>
                <LuChevronLeft />
              </IconButton>
            </Pagination.PrevTrigger>
          </GridItem>

          <GridItem colSpan={7}>
            <VStack align="start" gap="4">
              <VStack align="start" gap="0">
                <Heading textStyle="h2">{roundName}</Heading>
                <Pagination.PageText />
              </VStack>
              {isPending ? (
                <Loading />
              ) : (
                <AttemptsForm
                  header="Double Check Result"
                  headerAction={<DoubleCheckInfo />}
                  allowsBatchMode={false}
                />
              )}
            </VStack>
          </GridItem>

          <GridItem
            colSpan={1}
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            <Pagination.NextTrigger asChild>
              <IconButton>
                <LuChevronRight />
              </IconButton>
            </Pagination.NextTrigger>
          </GridItem>
        </SimpleGrid>
      </Stack>
    </Pagination.Root>
  );
}
