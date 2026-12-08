import { getRecordsQueryOptions } from "@/lib/wca/results/records";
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

const GENDER_ALL = "All";
const SHOW_MIXED = "mixed";
const REGION_WORLD = "world";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("results.records.title"),
  };
}
type RecordsPageProps = {
  searchParams: Promise<{ [key: string]: string | undefined }>;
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
  const {
    gender = GENDER_ALL,
    region = REGION_WORLD,
    show = SHOW_MIXED,
  } = await searchParams;

  const queryClient = new QueryClient();
  const options = getRecordsQueryOptions(serverQueryApi, {
    gender,
    region,
    show,
  });
  await queryClient.query(options).catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <FilteredRecords />
    </HydrationBoundary>
  );
}
