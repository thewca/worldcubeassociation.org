"use client";

import React from "react";
import _ from "lodash";
import { Alert, Tabs, VStack } from "@chakra-ui/react";
import Loading from "@/components/ui/loading";
import { ALL_REGIONS_VALUE } from "@/components/RegionSelector";
import RecordsTable from "@/components/results/RecordsTable";
import { RecordsFilterBox } from "@/components/results/FilterBox";
import { useT } from "@/lib/i18n/useI18n";
import ResultsFilterPanel from "@/components/results/ResultsFilterPanel";
import { useSearchParams } from "next/navigation";
import { route } from "nextjs-routes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SERVER_SEEDED_STALE_TIME } from "@/providers/WCAQueryClientProvider";
import useAPI from "@/lib/wca/useAPI";
import { GENDER_ALL, REGION_WORLD } from "@/lib/wca/results/filterDefaults";
import {
  getRecordsFilters,
  getRecordsQueryOptions,
  type RecordsFilters,
} from "@/lib/wca/results/records";

export default function FilteredRecords() {
  const api = useAPI();
  const searchParams = useSearchParams();
  const filters = getRecordsFilters(searchParams);
  const { data, isFetching, isPlaceholderData, error } = useQuery({
    ...getRecordsQueryOptions(api, filters),
    placeholderData: keepPreviousData,
    staleTime: SERVER_SEEDED_STALE_TIME,
  });
  const updateFilters = (changes: Partial<RecordsFilters>) => {
    const { eventIds, region, gender, view, groupBy } = {
      ...getRecordsFilters(new URLSearchParams(window.location.search)),
      ...changes,
    };
    const url = route({
      pathname: "/results/records",
      query: {
        event: eventIds.join(",") || undefined,
        region: region === REGION_WORLD ? undefined : region,
        gender: gender === GENDER_ALL ? undefined : gender,
        view: view === "history" ? view : undefined,
        group_by: groupBy === "type" ? groupBy : undefined,
      },
    });

    window.history.replaceState(null, "", url);
  };
  const filterActions = {
    setEvents: (eventIds: string[]) => updateFilters({ eventIds }),
    setRegion: (region: string) =>
      updateFilters({ region: region || REGION_WORLD }),
    setGender: (gender: string) => updateFilters({ gender }),
    setGroupBy: (groupBy: RecordsFilters["groupBy"]) =>
      updateFilters({ groupBy }),
  };
  const { eventIds, view, groupBy } = filters;
  const { t } = useT();
  const currentRecords = data?.records ?? {};

  const hasActiveFilters =
    eventIds.length > 0 ||
    (filters.region !== REGION_WORLD && filters.region !== ALL_REGIONS_VALUE) ||
    filters.gender !== GENDER_ALL;

  const filteredRecords =
    eventIds.length === 0 ? currentRecords : _.pick(currentRecords, eventIds);

  return (
    <VStack align="left" gap={2}>
      <ResultsFilterPanel
        timestamp={data?.timestamp}
        hasActiveFilters={hasActiveFilters}
        tabs={
          <Tabs.Root
            value={view}
            onValueChange={({ value }) =>
              updateFilters({
                view: value === "history" ? "history" : "current",
              })
            }
            variant="line"
          >
            <Tabs.List
              aria-label={t("results.records.title")}
              borderBottomWidth="0"
            >
              <Tabs.Trigger value="current">
                {t("results.records.current")}
              </Tabs.Trigger>
              <Tabs.Trigger value="history">
                {t("results.selector_elements.show_selector.history")}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        }
      >
        <RecordsFilterBox filterState={filters} filterActions={filterActions} />
      </ResultsFilterPanel>
      {isFetching && <Loading />}
      {error ? (
        <Alert.Root status="error">
          <Alert.Title>{t("results.records.load_error")}</Alert.Title>
        </Alert.Root>
      ) : (
        data &&
        !isPlaceholderData && (
          <RecordsTable
            records={filteredRecords}
            view={view}
            groupBy={groupBy}
          />
        )
      )}
    </VStack>
  );
}
