import {
  getRecordsFilters,
  getRecordsQueryOptions,
  type RecordsQueryFilters,
} from "@/lib/wca/results/records";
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
import FilteredRecords from "@/app/(wca)/[locale]/(content-pages)/results/records/filteredRecords";
import { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getT } from "@/lib/i18n/get18n";
import Loading from "@/components/ui/loading";
import { Heading, VStack } from "@chakra-ui/react";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("results.records.title"),
  };
}

type RecordsPageProps = {
  searchParams: Promise<SearchParams>;
};

export default async function RecordsPage({ searchParams }: RecordsPageProps) {
  const { t } = await getT();

  return (
    <VStack align="left" gap={2}>
      <Heading size={{ base: "3xl", md: "5xl" }}>
        {t("results.records.title")}
      </Heading>
      <Suspense fallback={<Loading />}>
        <Records searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}

async function Records({ searchParams }: RecordsPageProps) {
  const params = toURLSearchParams(await searchParams);
  const { gender, region, view } = getRecordsFilters(params);
  // Handle failures outside the cache so the browser can retry without caching an empty result.
  const state = await getRecordsState({ gender, region, view }).catch(
    () => null,
  );

  return (
    <HydrationBoundary state={state}>
      <FilteredRecords />
    </HydrationBoundary>
  );
}

async function getRecordsState(filters: RecordsQueryFilters) {
  "use cache: remote";
  cacheLife("minutes");

  const queryClient = new QueryClient();
  await queryClient.query(getRecordsQueryOptions(serverQueryApi, filters));
  return dehydrate(queryClient);
}
