import {
  getRankingsFilters,
  getRankingsQueryOptions,
} from "@/lib/wca/results/rankings";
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
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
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
  const entries = Object.entries(await searchParams).flatMap(([key, value]) => {
    const values = typeof value === "string" ? [value] : (value ?? []);
    return values.map((item) => [key, item]);
  });
  const filters = getRankingsFilters(new URLSearchParams(entries));

  const queryClient = new QueryClient();
  const options = getRankingsQueryOptions(serverQueryApi, filters);
  await queryClient.query(options).catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <FilteredRankings />
    </HydrationBoundary>
  );
}
