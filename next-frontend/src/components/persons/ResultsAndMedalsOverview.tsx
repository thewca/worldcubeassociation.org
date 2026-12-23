"use client";

import { Card, GridItem, SimpleGrid, Tabs } from "@chakra-ui/react";
import RecordSummaryCard from "./RecordSummaryCard";
import MedalSummaryCard from "./MedalSummaryCard";
import ResultsTab from "./ResultsTab";
import CompetitionsTab from "./CompetitionsTab";
import RecordsTab from "./RecordsTab";
import ChampionshipPodiumsTab from "./ChampionshipPodiums";
import MapTab from "./MapTab";
import _ from "lodash";
import { components } from "@/types/openapi";
import { useState } from "react";
import { useT } from "@/lib/i18n/useI18n";

export default function ResultsAndMedalsOverview({
  personDetails,
  wcaId,
  recordCount,
  medalCount,
  championshipPodiumCount,
}: {
  personDetails: components["schemas"]["V1PersonInfo"];
  wcaId: string;
  recordCount: number;
  medalCount: number;
  championshipPodiumCount: number;
}) {
  const { t } = useT();
  const [selectedMedals, setSelectedMedals] = useState<number[]>([]);

  const toggleMedal = (medal: number) =>
    setSelectedMedals((previousMedals) => _.xor(previousMedals, [medal]));

  const hasRecords = recordCount > 0;
  const hasMedals = medalCount > 0;
  const hasChampionshipPodiums = championshipPodiumCount !== 0;

  return (
    <SimpleGrid gap={8} columns={{ base: 1, md: 6 }} padding={0} pt={8}>
      {hasMedals && (
        <GridItem colSpan={{ base: 1, md: hasRecords ? 3 : 6 }}>
          <MedalSummaryCard
            gold={personDetails.medals.gold}
            silver={personDetails.medals.silver}
            bronze={personDetails.medals.bronze}
            selectedMedals={selectedMedals}
            toggleMedal={toggleMedal}
          />
        </GridItem>
      )}
      {hasRecords && (
        <GridItem colSpan={{ base: 1, md: hasMedals ? 3 : 6 }}>
          <RecordSummaryCard
            world={personDetails.records.world}
            continental={personDetails.records.continental}
            national={personDetails.records.national}
          />
        </GridItem>
      )}

      {/* Tabs */}
      <GridItem colSpan={{ base: 1, md: 6 }}>
        <Card.Root>
          <Tabs.Root
            defaultValue="results"
            fitContent
            variant="plain"
            lazyMount
            colorPalette="blue"
            highContrast
          >
            <Card.Header padding={0}>
              <Tabs.List>
                <Tabs.Trigger value="results">
                  {t("persons.show.results")}
                </Tabs.Trigger>
                <Tabs.Trigger value="competitions">
                  {t("competitions.index.title")}
                </Tabs.Trigger>
                {hasRecords && (
                  <Tabs.Trigger value="records">
                    {t("persons.show.records")}
                  </Tabs.Trigger>
                )}
                {hasChampionshipPodiums && (
                  <Tabs.Trigger value="championship-podiums">
                    {t("persons.show.championship_podiums")}
                  </Tabs.Trigger>
                )}
                <Tabs.Trigger value="map">
                  {t("persons.show.competitions_map")}
                </Tabs.Trigger>
                <Tabs.Indicator
                  bg="colorPalette.solid"
                  borderBottomRadius={0}
                />
              </Tabs.List>
            </Card.Header>
            <Card.Body>
              <Tabs.Content value="results">
                <ResultsTab
                  wcaId={wcaId}
                  eventsWithResults={personDetails.event_ids_with_results}
                  selectedMedals={selectedMedals}
                />
              </Tabs.Content>
              <Tabs.Content value="competitions">
                <CompetitionsTab wcaId={wcaId} />
              </Tabs.Content>
              {hasRecords && (
                <Tabs.Content value="records">
                  <RecordsTab wcaId={wcaId} selectedMedals={selectedMedals} />
                </Tabs.Content>
              )}
              {hasChampionshipPodiums && (
                <Tabs.Content value="championship-podiums">
                  <ChampionshipPodiumsTab
                    championshipPodiums={
                      personDetails.championship_podium_results
                    }
                  />
                </Tabs.Content>
              )}
              <Tabs.Content value="map">
                <MapTab wcaId={wcaId} />
              </Tabs.Content>
            </Card.Body>
          </Tabs.Root>
        </Card.Root>
      </GridItem>
    </SimpleGrid>
  );
}
