"use client";

import { useState } from "react";
import { Combobox, createListCollection } from "@chakra-ui/react";
import { LiveCompetitor } from "@/types/live";
import { useT } from "@/lib/i18n/useI18n";
import { normalizeForSearch } from "@/lib/live/normalizeForSearch";

export default function BulkQuitCombobox({
  competitors,
  onSelect,
}: {
  competitors: LiveCompetitor[];
  onSelect: (registrationId: number) => void;
}) {
  const { t } = useT();
  const [filterText, setFilterText] = useState("");

  const collection = createListCollection({
    items: competitors.filter(
      (competitor) =>
        normalizeForSearch(competitor.name).includes(
          normalizeForSearch(filterText),
        ) || parseInt(filterText, 10) === competitor.registrant_id,
    ),
    itemToValue: (competitor) => competitor.id.toString(),
    itemToString: (competitor) => competitor.name,
  });

  return (
    <Combobox.Root
      collection={collection}
      value={[]}
      inputBehavior="autohighlight"
      selectionBehavior="clear"
      onInputValueChange={(e) => setFilterText(e.inputValue)}
      onSelect={(e) => onSelect(parseInt(e.itemValue, 10))}
    >
      <Combobox.Control>
        <Combobox.Input
          aria-label={t("competitions.live.admin.type_to_search")}
          placeholder={t("competitions.live.admin.type_to_search")}
        />
        <Combobox.IndicatorGroup>
          <Combobox.Trigger />
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      {/* No Portal: render inside Dialog.Content so option clicks don't
          retarget to the table rows behind the modal. */}
      <Combobox.Positioner>
        <Combobox.Content>
          <Combobox.Empty>
            {competitors.length === 0
              ? t("competitions.live.admin.quit.bulk.all_marked")
              : t("search_results.index.not_found.generic")}
          </Combobox.Empty>
          {collection.items.map((competitor) => (
            <Combobox.Item item={competitor} key={competitor.id}>
              {`${competitor.name} (${competitor.registrant_id})`}
            </Combobox.Item>
          ))}
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox.Root>
  );
}
