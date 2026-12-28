"use client";

import { useState } from "react";
import {
  Combobox,
  Portal,
  Spinner,
  createListCollection,
} from "@chakra-ui/react";
import { LuSearch } from "react-icons/lu";
import useDebounce from "@/lib/hooks/useDebounce";
import useAPI from "@/lib/wca/useAPI";
import { useT } from "@/lib/i18n/useI18n";
import LiveCompetitionLink from "./LiveCompetitionLink";
import { components } from "@/types/openapi";

const DEBOUNCE_MS = 300;
const MAX_RESULTS = 10;

type CompetitionIndex = components["schemas"]["CompetitionIndex"];

export default function LiveCompetitionSearch() {
  const { t } = useT();
  const api = useAPI();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
  const hasQuery = debouncedQuery.length > 0;

  const {
    data: competitions = [],
    isFetching,
    isError,
  } = api.useQuery(
    "get",
    "/v0/competition_index",
    {
      params: {
        query: {
          q: debouncedQuery,
          include_cancelled: false,
          sort: "-start_date",
          per_page: MAX_RESULTS,
        },
      },
    },
    { enabled: hasQuery },
  );

  const visibleCompetitions = hasQuery ? competitions : [];

  const collection = createListCollection<CompetitionIndex>({
    items: visibleCompetitions,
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
                {isError
                  ? t("errors.next_frontend.load_error.competitions")
                  : t("competitions.results.no_results")}
              </Combobox.Empty>
            )}
            {visibleCompetitions.map((competition) => (
              <Combobox.Item item={competition} key={competition.id} asChild>
                <LiveCompetitionLink competition={competition} />
              </Combobox.Item>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  );
}
