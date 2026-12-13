import {
  getRecordsFilters,
  getRecordsQueryOptions,
} from "@/lib/wca/results/records";
import { serverQueryApi } from "@/lib/wca/wcaAPI";
import {
  dehydrate,
  HydrationBoundary,
  noop,
  QueryClient,
} from "@tanstack/react-query";
import React, { Suspense } from "react";
import FilteredRecords from "@/app/(wca)/[locale]/(content-pages)/results/records/filteredRecords";
import { Metadata } from "next";
import { getT } from "@/lib/i18n/get18n";
import Loading from "@/components/ui/loading";
import { Heading, VStack } from "@chakra-ui/react";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("results.records.title"),
  };
}

type SearchParams = Record<string, string | string[] | undefined>;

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

  const queryClient = new QueryClient();
  const options = getRecordsQueryOptions(
    serverQueryApi,
    getRecordsFilters(params),
  );
  await queryClient.query(options).catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <FilteredRecords />
    </HydrationBoundary>
  );
}

function toURLSearchParams(searchParams: SearchParams) {
  const entries = Object.entries(searchParams).flatMap(([key, value]) => {
    const values = typeof value === "string" ? [value] : (value ?? []);
    return values.map((item) => [key, item]);
  });

  return new URLSearchParams(entries);
}
