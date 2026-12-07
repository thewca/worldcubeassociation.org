"use client";

import { useState } from "react";
import {
  Combobox,
  HStack,
  Icon,
  Link,
  Portal,
  Spinner,
  createListCollection,
} from "@chakra-ui/react";
import { LuExternalLink, LuSearch } from "react-icons/lu";
import { route } from "nextjs-routes";
import { useQuery } from "@tanstack/react-query";
import { uniqBy } from "lodash";
import useDebounce from "@/lib/hooks/useDebounce";
import useAPI from "@/lib/wca/useAPI";
import { useT } from "@/lib/i18n/useI18n";
import WcaFlag from "@/components/WcaFlag";
import {
  toLiveCompetition,
  type LiveCompetition,
} from "@/lib/wca/live/liveCompetition";
import { fetchWcaLiveCompetitions } from "@/lib/wca/live/wcaLiveCompetitions";

const DEBOUNCE_MS = 300;
const MAX_RESULTS = 10;

export default function LiveCompetitionSearch({
  cubingChinaCompetitions,
}: {
  cubingChinaCompetitions: LiveCompetition[];
}) {
  const { t } = useT();
  const api = useAPI();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
  const hasQuery = debouncedQuery.length > 0;

  const integrated = api.useQuery(
    "get",
    "/v0/competition_index",
    {
      params: {
        query: {
          q: debouncedQuery,
          scoretaking_software: "internal",
          sort: "-start_date",
          per_page: MAX_RESULTS,
        },
      },
    },
    { enabled: hasQuery },
  );

  const legacyWcaLive = useQuery({
    queryKey: ["wca-live-competition-search", debouncedQuery],
    queryFn: () =>
      fetchWcaLiveCompetitions({ filter: debouncedQuery, limit: MAX_RESULTS }),
    enabled: hasQuery,
    retry: false,
  });
  const isFetching = integrated.isFetching || legacyWcaLive.isFetching;

  const normalizedQuery = debouncedQuery.toLowerCase();
  const matchingCubingChinaCompetitions = cubingChinaCompetitions.filter(
    ({ name }) => name.toLowerCase().includes(normalizedQuery),
  );
  const competitions: LiveCompetition[] = hasQuery
    ? uniqBy(
        [
          ...(integrated.data ?? []),
          ...matchingCubingChinaCompetitions,
          ...(legacyWcaLive.data ?? []).map(toLiveCompetition),
        ],
        "id",
      )
        .toSorted((a, b) => b.start_date.localeCompare(a.start_date))
        .slice(0, MAX_RESULTS)
    : [];

  const collection = createListCollection<LiveCompetition>({
    items: competitions,
    itemToValue: (competition) => competition.id,
    itemToString: (competition) => competition.name,
  });

  return (
    <Combobox.Root
      collection={collection}
      onInputValueChange={(e) => setQuery(e.inputValue)}
      width={{ base: "full", md: "xs" }}
    >
      <Combobox.Control>
        {/* iOS Safari zooms the whole page when a focused input is under 16px. */}
        <Combobox.Input
          aria-label={t("competitions.live.overview.search")}
          placeholder={t("competitions.live.overview.search")}
          fontSize="md"
        />
        <Combobox.IndicatorGroup>
          {isFetching ? <Spinner size="xs" /> : <LuSearch />}
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      <Portal>
        <Combobox.Positioner>
          <Combobox.Content>
            {hasQuery && !isFetching && (
              <Combobox.Empty>
                {integrated.isError || legacyWcaLive.isError
                  ? t("errors.next_frontend.load_error.results")
                  : t("competitions.results.no_results")}
              </Combobox.Empty>
            )}
            {competitions.map((competition) => (
              <Combobox.Item item={competition} key={competition.id} asChild>
                <Link
                  href={
                    competition.externalHref
                      ? competition.externalHref
                      : route({
                          pathname: "/competitions/[competitionId]/live",
                          query: { competitionId: competition.id },
                        })
                  }
                  target={competition.externalHref ? "_blank" : undefined}
                  rel={
                    competition.externalHref ? "noopener noreferrer" : undefined
                  }
                  unstyled
                >
                  <HStack gap="2">
                    <WcaFlag
                      code={competition.country_iso2}
                      flexShrink="0"
                      aria-hidden
                    />
                    {competition.name}
                    {competition.externalHref && (
                      <Icon size="xs" flexShrink="0" aria-hidden asChild>
                        <LuExternalLink />
                      </Icon>
                    )}
                  </HStack>
                </Link>
              </Combobox.Item>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  );
}
