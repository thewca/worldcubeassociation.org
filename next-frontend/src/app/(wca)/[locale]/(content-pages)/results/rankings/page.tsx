import { getRankings } from "@/lib/wca/results/rankings";

import React, { Suspense } from "react";
import FilteredRankings from "@/app/(wca)/[locale]/(content-pages)/results/rankings/filteredRankings";
import { Metadata } from "next";
import { getT } from "@/lib/i18n/get18n";
import OpenapiError from "@/components/ui/openapiError";
import Loading from "@/components/ui/loading";
import { Heading, VStack } from "@chakra-ui/react";
import { FOUR_PAD_FILTERABLE_EVENT_IDS } from "@/lib/wca/data/events";

const GENDER_ALL = "All";
const SHOW_100_PERSONS = "100 persons";
const REGION_WORLD = "world";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("results.rankings.title"),
  };
}

type RankingsPageProps = {
  searchParams: Promise<{ [key: string]: string | undefined }>;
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
  const {
    gender = GENDER_ALL,
    region = REGION_WORLD,
    show = SHOW_100_PERSONS,
    event_id: eventId = "333",
    type = "single",
    is_4_pad: is4PadParam,
  } = await searchParams;

  const is4Pad =
    is4PadParam === "true" && FOUR_PAD_FILTERABLE_EVENT_IDS.includes(eventId);

  const { data, error, response } = await getRankings({
    gender,
    region,
    show,
    eventId,
    type,
    is4Pad,
  });

  const { t } = await getT();

  if (error) return <OpenapiError response={response} t={t} />;

  return (
    <>
      <FilteredRankings
        searchParams={{
          gender,
          region,
          event: eventId,
          rankingType: type,
          show,
          is4Pad,
        }}
        rankings={data.rankings}
        timestamp={data.timestamp}
      />
    </>
  );
}
