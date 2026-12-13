"use client";

import { Alert, VStack } from "@chakra-ui/react";
import Loading from "@/components/ui/loading";
import { RankingsFilterBox } from "@/components/results/FilterBox";
import { useT } from "@/lib/i18n/useI18n";
import { getMediumDateString } from "@/lib/wca/dates";
import { useLocale } from "@/lib/i18n/LocaleProvider";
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
  const { data, isFetching, isPlaceholderData, error } = useQuery({
    ...getRankingsQueryOptions(api, filters),
    placeholderData: keepPreviousData,
  });

  const updateFilters = (changes: Partial<RankingsFilters>) => {
    const url = createUrl({
      ...getRankingsFilters(new URLSearchParams(window.location.search)),
      ...changes,
    });
    window.history.replaceState(null, "", url);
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
  const lng = useLocale();

  return (
    <VStack align="left" gap={2}>
      {data &&
        t("results.last_updated_html", {
          timestamp: getMediumDateString(data.timestamp, lng),
        })}
      <RankingsFilterBox filterState={filters} filterActions={filterActions} />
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
