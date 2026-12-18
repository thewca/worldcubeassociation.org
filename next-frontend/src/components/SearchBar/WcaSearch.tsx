"use client";

import React, { useState } from "react";
import {
  Combobox,
  Portal,
  Spinner,
  Text,
  type TextProps,
  createListCollection,
} from "@chakra-ui/react";
import { LuSearch } from "react-icons/lu";
import { useRouter } from "next/navigation";
import useDebounce from "@/lib/hooks/useDebounce";
import useAPI from "@/lib/wca/useAPI";
import { useT } from "@/lib/i18n/useI18n";
import SearchResultContent from "@/components/search/SearchResultContent";
import { useCloseMobileNav } from "@/components/MobileNav";
import {
  searchPageRoute,
  searchResultRoute,
} from "@/lib/wca/search/searchRoutes";
import type { components } from "@/types/openapi";
import { Trans } from "react-i18next";
import { TFunction } from "i18next";

const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 3;

// The API returns every competition before the first person, so a search like "ethan" filled the
//   dropdown with competitions and looked like it had found no competitors. Grouping by type and
//   capping each group keeps every kind of match in view; "Search for ..." leads to the full list.
const MAX_RESULTS_PER_GROUP = 5;

const RESULT_GROUPS = [
  { resultClass: "person", labelKey: "search_results.index.people" },
  { resultClass: "competition", labelKey: "search_results.index.competitions" },
  {
    resultClass: "regulation",
    labelKey: "search_results.index.regulations_and_guidelines",
  },
  { resultClass: "incident", labelKey: "search_results.index.incidents" },
] as const;

type SearchResult = components["schemas"]["SearchResult"];

// Synthetic option, added client-side, that links to the full search page.
type SearchTextItem = {
  class: "text";
  id: string;
  search: string;
};

type ComboItem = SearchResult | SearchTextItem;

const itemValue = (item: ComboItem) => `${item.class}-${item.id}`;

const itemLabel = (item: ComboItem) => {
  switch (item.class) {
    case "competition":
    case "person":
      return item.name;
    case "incident":
      return item.title;
    case "text":
      return item.search;
    case "regulation":
    default:
      return item.id;
  }
};

// The dropdown is only as wide as the input, so a query without spaces has to break mid-word.
//   Chakra's preflight sets `break-word` on every element, so the prop can't be inherited and
//   each element holding text needs it directly.
function TextAnywhere(props: TextProps) {
  return <Text overflowWrap="anywhere" {...props} />;
}

function ResultContent({ item, t }: { item: ComboItem; t: TFunction }) {
  if (item.class === "text") {
    return (
      <Trans
        parent={TextAnywhere}
        t={t}
        i18nKey="search_results.index.search_for"
        values={{
          search_string: item.search,
        }}
        components={{
          b: <Text as="b" fontWeight="bold" overflowWrap="anywhere" />,
        }}
      />
    );
  }

  return <SearchResultContent result={item} t={t} />;
}

export default function WcaSearch() {
  const { t } = useT();
  const api = useAPI();
  const router = useRouter();
  const closeMobileNav = useCloseMobileNav();

  const [query, setQuery] = useState("");
  const [highlightedValue, setHighlightedValue] = useState<string | null>(null);

  const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
  const hasQuery = debouncedQuery.length >= MIN_QUERY_LENGTH;

  const { data, isFetching: loading } = api.useQuery(
    "get",
    "/v0/search",
    { params: { query: { q: debouncedQuery } } },
    { enabled: hasQuery },
  );

  const searchOption: SearchTextItem = {
    class: "text",
    id: "search",
    search: query,
  };

  // Results from a previous query are hidden until the current query is long
  // enough and its fetch resolves.
  const visibleResults = hasQuery ? (data?.result ?? []) : [];

  const resultGroups = RESULT_GROUPS.map(({ resultClass, labelKey }) => ({
    labelKey,
    results: visibleResults
      .filter((result) => result.class === resultClass)
      .slice(0, MAX_RESULTS_PER_GROUP),
  })).filter((group) => group.results.length > 0);

  const groupedResults = resultGroups.flatMap((group) => group.results);

  const items: ComboItem[] =
    query.length > 0 ? [searchOption, ...groupedResults] : groupedResults;

  const collection = createListCollection({
    items,
    itemToValue: itemValue,
    itemToString: itemLabel,
  });

  // The navbar survives client-side navigation, so before navigating we close the
  // mobile drawer and dismiss the keyboard. Otherwise the open menu covers the new
  // page and it looks like nothing happened. Both exit paths run while the input
  // has focus, so blurring the active element targets the input.
  const leaveSearch = () => {
    closeMobileNav();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  // Enter with nothing highlighted used to close the box and go nowhere. Anything the competitor
  //   has typed is a good enough query for the full search page, so send them there.
  //   `isComposing` leaves Enter alone while an IME candidate is being confirmed.
  const handleEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      event.key === "Enter" &&
      highlightedValue === null &&
      !event.nativeEvent.isComposing &&
      query.length > 0
    ) {
      leaveSearch();
      router.push(searchPageRoute(query));
    }
  };

  const handleSelect = (value: string) => {
    const selected = items.find((item) => itemValue(item) === value);

    if (!selected) return;

    leaveSearch();

    // Regulations live in a document that Next.js doesn't route, so they need a
    // full navigation rather than a client-side push.
    if (selected.class === "regulation") {
      window.location.assign(selected.url);
    } else if (selected.class === "text") {
      router.push(searchPageRoute(selected.search));
    } else {
      router.push(searchResultRoute(selected));
    }
  };

  return (
    <Combobox.Root
      collection={collection}
      // Highlighting the first option (which is always "Search for ...") makes
      // pressing enter open the full search page.
      inputBehavior="autohighlight"
      // The navbar survives client-side navigation, so an uncontrolled value would keep the last
      //   pick selected, and picking it again wouldn't fire `onValueChange`.
      value={[]}
      highlightedValue={highlightedValue}
      onHighlightChange={(e) => setHighlightedValue(e.highlightedValue)}
      onInputValueChange={(e) => setQuery(e.inputValue)}
      onValueChange={(e) => handleSelect(e.value[0])}
      selectionBehavior="clear"
      width="full"
      maxW="xl"
      ms="auto"
      me={{ base: "auto", xl: 0 }}
      placeholder={t("common.search_site")}
    >
      <Combobox.Control>
        {/* The combobox recipe sets `sm` (14px) here, and iOS Safari zooms the whole page when
            a focused input is under 16px. */}
        <Combobox.Input onKeyDown={handleEnter} fontSize="md" />
        <Combobox.IndicatorGroup>
          {loading ? <Spinner size="xs" /> : <LuSearch />}
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      <Portal>
        <Combobox.Positioner>
          {/* minW set to avoid strange behaviour on narrower size */}
          <Combobox.Content minW="3xs">
            {query.length > 0 && (
              <Combobox.Item item={searchOption} key={itemValue(searchOption)}>
                <ResultContent item={searchOption} t={t} />
                <Combobox.ItemIndicator />
              </Combobox.Item>
            )}
            {resultGroups.map((group) => (
              <Combobox.ItemGroup key={group.labelKey}>
                <Combobox.ItemGroupLabel>
                  {t(group.labelKey)}
                </Combobox.ItemGroupLabel>
                {group.results.map((item) => (
                  <Combobox.Item item={item} key={itemValue(item)}>
                    <ResultContent item={item} t={t} />
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
              </Combobox.ItemGroup>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  );
}
