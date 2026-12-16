import {
  getRankingsFilters,
  getRankingsQueryOptions,
  type RankingsFilters,
} from "@/lib/wca/results/rankings";
import {
  type SearchParams,
  toURLSearchParams,
} from "@/lib/wca/results/searchParams";
import { serverQueryApi } from "@/lib/wca/wcaAPI";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import React, { Suspense } from "react";
import FilteredRankings from "@/app/(wca)/[locale]/(content-pages)/results/rankings/filteredRankings";
import { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getT } from "@/lib/i18n/get18n";
import Loading from "@/components/ui/loading";
import { Heading, VStack } from "@chakra-ui/react";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("results.rankings.title"),
  };
}

type RankingsPageProps = {
  searchParams: Promise<SearchParams>;
};

export default async function RankingsPage({
  searchParams,
}: RankingsPageProps) {
  const { t } = await getT();

  return (
    <VStack align="left" gap={2}>
      <Heading size={{ base: "3xl", md: "5xl" }}>
        {t("results.rankings.title")}
      </Heading>
      <Suspense fallback={<Loading />}>
        <Rankings searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}

async function Rankings({ searchParams }: RankingsPageProps) {
  const params = toURLSearchParams(await searchParams);
  const filters = getRankingsFilters(params);
  // Handle failures outside the cache so the browser can retry without caching an empty result.
  const state = await getRankingsState(filters).catch(() => null);

  return (
    <HydrationBoundary state={state}>
      <FilteredRankings />
    </HydrationBoundary>
  );
}

async function getRankingsState(filters: RankingsFilters) {
  "use cache: remote";
  cacheLife("minutes");

  const queryClient = new QueryClient();
  await queryClient.query(getRankingsQueryOptions(serverQueryApi, filters));
  return dehydrate(queryClient);
}
