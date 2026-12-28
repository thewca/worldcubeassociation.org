"use client";

import { Alert, Tabs, VStack } from "@chakra-ui/react";
import { startTransition, useOptimistic } from "react";
import LastUpdatedTimestamp from "@/components/results/LastUpdatedTimestamp";
import Loading from "@/components/ui/loading";
import { RankingsFilterBox } from "@/components/results/FilterBox";
import { useT } from "@/lib/i18n/useI18n";
import { FOUR_PAD_FILTERABLE_EVENT_IDS } from "@/lib/wca/data/events";
import ResultsFilterPanel from "@/components/results/ResultsFilterPanel";
import { ALL_REGIONS_VALUE } from "@/components/RegionSelector";
import RankingsTable from "@/components/results/RankingsTable";
import { useSearchParams } from "next/navigation";
import { route } from "nextjs-routes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SERVER_SEEDED_STALE_TIME } from "@/providers/WCAQueryClientProvider";
import useAPI from "@/lib/wca/useAPI";
import {
  getRankingsFilters,
  getRankingsQueryOptions,
  type RankingsFilters,
} from "@/lib/wca/results/rankings";
import {
  DEFAULT_RANKING_EVENT,
  DEFAULT_RANKING_TYPE,
  GENDER_ALL,
  REGION_WORLD,
  SHOW_100_PERSONS,
} from "@/lib/wca/results/filterDefaults";

function createUrl(params: RankingsFilters) {
  const { event, region, gender, show, rankingType, is4Pad } = params;
  const applies4PadFilter =
    is4Pad && FOUR_PAD_FILTERABLE_EVENT_IDS.includes(event);

  return route({
    pathname: "/results/rankings",
    query: {
      event_id: event === DEFAULT_RANKING_EVENT ? undefined : event,
      region:
        region === REGION_WORLD || region === ALL_REGIONS_VALUE
          ? undefined
          : region,
      gender: gender === GENDER_ALL ? undefined : gender,
      show: show === SHOW_100_PERSONS ? undefined : show,
      type: rankingType === DEFAULT_RANKING_TYPE ? undefined : rankingType,
      is_4_pad: applies4PadFilter ? "true" : undefined,
    },
  });
}

export default function FilteredRankings() {
  const searchParams = useSearchParams();
  return <RankingsView searchParams={searchParams} />;
}

export function RankingsView({
  searchParams,
}: {
  searchParams?: URLSearchParams;
}) {
  const api = useAPI();
  const filters = getRankingsFilters(searchParams ?? new URLSearchParams());
  // Accept the next selection even while a cached table is still rendering.
  const [filterState, setFilterState] = useOptimistic(filters);
  const { data, isPending, isPlaceholderData, isLoadingError } = useQuery({
    ...getRankingsQueryOptions(api, filters),
    enabled: !!searchParams,
    placeholderData: keepPreviousData,
    staleTime: SERVER_SEEDED_STALE_TIME,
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
    setIs4Pad: (is4Pad: boolean) => updateFilters({ is4Pad }),
  };

  const { t } = useT();
  const { event, region, gender, show, rankingType, is4Pad } = filterState;
  const isByRegion = show === "by region";
  const hasActiveFilters =
    event !== DEFAULT_RANKING_EVENT ||
    gender !== GENDER_ALL ||
    rankingType !== DEFAULT_RANKING_TYPE ||
    is4Pad ||
    (!isByRegion && region !== REGION_WORLD && region !== ALL_REGIONS_VALUE);

  return (
    <VStack align="left" gap={2} inert={!searchParams}>
      {!isLoadingError && <LastUpdatedTimestamp timestamp={data?.timestamp} />}
      <ResultsFilterPanel
        defaultOpen
        hasActiveFilters={hasActiveFilters}
        tabs={
          <Tabs.Root
            value={show}
            onValueChange={({ value }) => filterActions.setShow(value)}
            variant="line"
            minW={0}
            overflowX="auto"
            // Overlap with the full width panel divider
            mb="-1px"
          >
            <Tabs.List
              aria-label={t("results.rankings.title")}
              borderBottomColor="transparent"
            >
              <Tabs.Trigger value={SHOW_100_PERSONS}>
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
      {(isPending || isPlaceholderData) && <Loading />}
      {isLoadingError ? (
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
