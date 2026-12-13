"use client";

import { Alert, Tabs, VStack } from "@chakra-ui/react";
import { startTransition, useOptimistic } from "react";
import Loading from "@/components/ui/loading";
import { RankingsFilterBox } from "@/components/results/FilterBox";
import { useT } from "@/lib/i18n/useI18n";
import ResultsFilterPanel from "@/components/results/ResultsFilterPanel";
import { ALL_REGIONS_VALUE } from "@/components/RegionSelector";
import RankingsTable from "@/components/results/RankingsTable";
import { useSearchParams } from "next/navigation";
import { route } from "nextjs-routes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useAPI from "@/lib/wca/useAPI";
import {
  getRankingsFilters,
  getRankingsQueryOptions,
  type RankingsFilters,
  REGION_WORLD,
} from "@/lib/wca/results/rankings";

function createUrl(params: RankingsFilters) {
  const { event, region, gender, show, rankingType } = params;
  return route({
    pathname: "/results/rankings",
    query: { event_id: event, region, gender, show, type: rankingType },
  });
}

export default function FilteredRankings() {
  const api = useAPI();
  const searchParams = useSearchParams();
  const filters = getRankingsFilters(searchParams);
  // Accept the next selection even while a cached table is still rendering.
  const [filterState, setFilterState] = useOptimistic(filters);
  const { data, isFetching, isPlaceholderData, error } = useQuery({
    ...getRankingsQueryOptions(api, filters),
    placeholderData: keepPreviousData,
  });

  const updateFilters = (changes: Partial<RankingsFilters>) => {
    const nextFilters = {
      ...getRankingsFilters(new URLSearchParams(window.location.search)),
      ...changes,
    };
    startTransition(() => {
      setFilterState(nextFilters);
      window.history.replaceState(null, "", createUrl(nextFilters));
    });
  };

  const filterActions = {
    setEvent: (event: string) =>
      updateFilters(
        event === "333mbf" ? { event, rankingType: "single" } : { event },
      ),
    setRegion: (region: string) =>
      updateFilters({ region: region || REGION_WORLD }),
    setGender: (gender: string) => updateFilters({ gender }),
    setShow: (show: string) => updateFilters({ show }),
    setType: (rankingType: string) => updateFilters({ rankingType }),
  };

  const { t } = useT();
  const { event, region, gender, show, rankingType } = filterState;
  const isByRegion = show === "by region";
  const hasActiveFilters =
    event !== "333" ||
    gender !== "All" ||
    rankingType !== "single" ||
    (!isByRegion && region !== "world" && region !== ALL_REGIONS_VALUE);

  return (
    <VStack align="left" gap={2}>
      <ResultsFilterPanel
        timestamp={data?.timestamp}
        hasActiveFilters={hasActiveFilters}
        tabs={
          <Tabs.Root
            value={show}
            onValueChange={({ value }) => filterActions.setShow(value)}
            variant="line"
            minW={0}
            overflowX="auto"
          >
            <Tabs.List
              aria-label={t("results.rankings.title")}
              borderBottomWidth="0"
            >
              <Tabs.Trigger value="100 persons">
                {t("results.selector_elements.show_selector.persons")}
              </Tabs.Trigger>
              <Tabs.Trigger value="100 results">
                {t("results.selector_elements.show_selector.results")}
              </Tabs.Trigger>
              <Tabs.Trigger value="by region">
                {t("results.selector_elements.show_selector.by_region")}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        }
      >
        <RankingsFilterBox
          filterState={filterState}
          filterActions={filterActions}
          hideRegion={isByRegion}
        />
      </ResultsFilterPanel>
      {isFetching && <Loading />}
      {error ? (
        <Alert.Root status="error">
          <Alert.Title>{t("results.rankings.load_error")}</Alert.Title>
        </Alert.Root>
      ) : (
        data &&
        !isPlaceholderData && (
          <RankingsTable
            rankings={data.rankings}
            isAverage={filters.rankingType === "average"}
            isByRegion={filters.show === "by region"}
          />
        )
      )}
    </VStack>
  );
}
