import {
  Grid,
  GridItem,
  Stack,
  Field,
  Select,
  Portal,
  createListCollection,
  SegmentGroup,
} from "@chakra-ui/react";
import _ from "lodash";
import { startTransition, useOptimistic } from "react";
import { useT } from "@/lib/i18n/useI18n";
import RegionSelector from "@/components/RegionSelector";
import {
  FormEventSelector,
  SingleEventSelector,
} from "@/components/EventSelector";
import events, { FOUR_PAD_FILTERABLE_EVENT_IDS } from "@/lib/wca/data/events";
import type { RecordsFilters } from "@/lib/wca/results/records";

type FilterState = {
  region: string;
  gender: string;
};

type FilterActions = {
  setRegion: (region: string) => void;
  setGender: (gender: string) => void;
};

interface FilterBoxProps {
  hideRegion?: boolean;
  filterState: FilterState;
  filterActions: FilterActions;
  eventPicker: React.ReactElement;
  children: React.ReactNode;
}

interface RecordsFilterBoxProps {
  filterState: RecordsFilters;
  filterActions: FilterActions & {
    setEvents: (eventIds: string[]) => void;
    setGroupBy: (groupBy: RecordsFilters["groupBy"]) => void;
  };
}

interface RankingsFilterBoxProps {
  hideRegion: boolean;
  filterState: FilterState & {
    event: string;
    rankingType: string;
    is4Pad: boolean;
  };
  filterActions: FilterActions & {
    setEvent: (event: string) => void;
    setType: (type: string) => void;
    setIs4Pad: (is4Pad: boolean) => void;
  };
}

interface SegmentedFieldProps {
  label: string;
  value: string;
  items: { label: string; value: string }[];
  onChange: (value: string) => void;
}

// Use a select on narrow screens where the segmented controls don't fit.
function SegmentedField({
  label,
  value,
  items,
  onChange,
}: SegmentedFieldProps) {
  const collection = createListCollection({ items });

  return (
    <Field.Root w="auto">
      <Field.Label>{label}</Field.Label>
      <SegmentGroup.Root
        hideBelow="sm"
        value={value}
        onValueChange={(e) => onChange(e.value!)}
        size="md"
      >
        <SegmentGroup.Indicator />
        <SegmentGroup.Items items={items} />
      </SegmentGroup.Root>
      <Select.Root
        hideFrom="sm"
        collection={collection}
        value={[value]}
        onValueChange={({ value }) => value[0] && onChange(value[0])}
        width="full"
        lazyMount
      >
        <Select.HiddenSelect />
        <Select.Control>
          <Select.Trigger aria-label={label}>
            <Select.ValueText />
          </Select.Trigger>
          <Select.IndicatorGroup>
            <Select.Indicator />
          </Select.IndicatorGroup>
        </Select.Control>
        <Portal>
          <Select.Positioner>
            <Select.Content>
              {items.map((item) => (
                <Select.Item item={item} key={item.value}>
                  <Select.ItemText>{item.label}</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Positioner>
        </Portal>
      </Select.Root>
    </Field.Root>
  );
}

export function RecordsFilterBox({
  filterState,
  filterActions,
}: RecordsFilterBoxProps) {
  const { t } = useT();
  // Keep the picker responsive while the history table renders.
  const [eventIds, setEventIds] = useOptimistic(filterState.eventIds);
  const selectEvents = (next: string[]) => {
    startTransition(() => {
      setEventIds(next);
      filterActions.setEvents(next);
    });
  };

  return (
    <FilterBox
      filterState={filterState}
      filterActions={filterActions}
      eventPicker={
        <FormEventSelector
          title={t("competitions.competition_form.events")}
          selectedEvents={eventIds}
          onEventClick={(eventId) => selectEvents(_.xor(eventIds, [eventId]))}
          onClearClick={() => selectEvents([])}
        />
      }
    >
      {filterState.view === "current" && (
        <SegmentedField
          label={t("results.records.group_by")}
          value={filterState.groupBy}
          items={[
            { value: "event", label: t("results.table_elements.event") },
            { value: "type", label: t("results.records.single_average") },
          ]}
          onChange={(value) =>
            filterActions.setGroupBy(value === "type" ? "type" : "event")
          }
        />
      )}
    </FilterBox>
  );
}

export function RankingsFilterBox({
  hideRegion,
  filterState,
  filterActions,
}: RankingsFilterBoxProps) {
  const { t } = useT();

  const rankingTypes = events.byId[filterState.event]?.is_multiple_blindfolded
    ? ["single"]
    : ["single", "average"];
  const rankingTypeItems = rankingTypes.map((value) => ({
    value,
    label: t(`results.selector_elements.type_selector.${value}`),
  }));

  const handleEventClick = (eventId: string) => {
    if (eventId !== filterState.event) {
      filterActions.setEvent(eventId);
    }
  };

  return (
    <FilterBox
      hideRegion={hideRegion}
      filterState={filterState}
      filterActions={filterActions}
      eventPicker={
        <SingleEventSelector
          title={t("competitions.competition_form.events")}
          selectedEvent={filterState.event}
          onEventClick={handleEventClick}
        />
      }
    >
      <SegmentedField
        label={t("results.selector_elements.type_selector.type")}
        value={filterState.rankingType}
        items={rankingTypeItems}
        onChange={filterActions.setType}
      />
      {FOUR_PAD_FILTERABLE_EVENT_IDS.includes(filterState.event) && (
        <SegmentedField
          label={t("results.selector_elements.timer_type_selector.timer_type")}
          value={filterState.is4Pad ? "4pad" : "all"}
          items={[
            {
              value: "all",
              label: t("results.selector_elements.timer_type_selector.all"),
            },
            {
              value: "4pad",
              label: t(
                "results.selector_elements.timer_type_selector.four_pad_only",
              ),
            },
          ]}
          onChange={(value) => filterActions.setIs4Pad(value === "4pad")}
        />
      )}
    </FilterBox>
  );
}

function FilterBox({
  hideRegion,
  filterState,
  filterActions,
  eventPicker,
  children,
}: FilterBoxProps) {
  const { t } = useT();

  return (
    <Grid
      bg="bg"
      w="full"
      p={{ base: 4, md: 6 }}
      borderRadius="md"
      boxShadow="sm"
      templateColumns={{
        base: "minmax(0, 1fr)",
        md: hideRegion
          ? undefined
          : "minmax(0, {sizes.sm}) minmax(max-content, 1fr)",
      }}
      gap={2}
      columnGap={{ md: 4 }}
    >
      <GridItem gridColumn="1 / -1" minW={0}>
        {eventPicker}
      </GridItem>
      {!hideRegion && (
        <RegionSelector
          region={filterState.region}
          onRegionChange={filterActions.setRegion}
          label={t("common.country")}
          t={t}
          name={t("delegates_page.all_regions")}
        />
      )}
      <Stack
        direction={{ base: "column", sm: "row" }}
        flexWrap="wrap"
        gap={{ base: 2, md: 4 }}
        justifySelf={{ md: "start" }}
      >
        <SegmentedField
          label={t("results.selector_elements.gender_selector.gender")}
          value={filterState.gender}
          items={[
            {
              value: "All",
              label: t("results.selector_elements.gender_selector.gender_all"),
            },
            {
              value: "Male",
              label: t("results.selector_elements.gender_selector.male"),
            },
            {
              value: "Female",
              label: t("results.selector_elements.gender_selector.female"),
            },
          ]}
          onChange={filterActions.setGender}
        />
        {children}
      </Stack>
    </Grid>
  );
}
