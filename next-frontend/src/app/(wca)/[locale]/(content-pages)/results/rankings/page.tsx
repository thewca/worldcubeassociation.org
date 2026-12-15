import {
  getRankingsFilters,
  getRankingsQueryOptions,
} from "@/lib/wca/results/rankings";
import {
  type SearchParams,
  toURLSearchParams,
} from "@/lib/wca/results/searchParams";
import { serverQueryApi } from "@/lib/wca/wcaAPI";
import {
  dehydrate,
  HydrationBoundary,
  noop,
  QueryClient,
} from "@tanstack/react-query";
import React, { Suspense } from "react";
import FilteredRankings from "@/app/(wca)/[locale]/(content-pages)/results/rankings/filteredRankings";
import { Metadata } from "next";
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

  const queryClient = new QueryClient();
  const options = getRankingsQueryOptions(serverQueryApi, filters);
  await queryClient.query(options).catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <FilteredRankings />
    </HydrationBoundary>
  );
}
