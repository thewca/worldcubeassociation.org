"use client";

import {
  Box,
  Button,
  ButtonGroup,
  Card,
  Checkbox,
  ClientOnly,
  Collapsible,
  CloseButton,
  DatePicker,
  Field,
  Group,
  Heading,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  NativeSelect,
  NumberInput,
  parseDate,
  Portal,
  SegmentGroup,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  VStack,
  Select,
  createListCollection,
} from "@chakra-ui/react";
import { AllCompsIcon } from "@/components/icons/AllCompsIcon";
import MapIcon from "@/components/icons/MapIcon";
import ListIcon from "@/components/icons/ListIcon";
import CompetitionTableRow from "@/components/CompetitionTableRow";
import WhyCompeteCard from "@/components/competitions/WhyCompeteCard";
// import CompRegoFullButOpenOrangeIcon from "@/components/icons/CompRegoFullButOpen_orangeIcon";
import CompRegoNotFullOpenGreenIcon from "@/components/icons/CompRegoNotFullOpen_greenIcon";
import CompRegoNotOpenYetGreyIcon from "@/components/icons/CompRegoNotOpenYet_greyIcon";
import CompRegoClosedRedIcon from "@/components/icons/CompRegoClosed_redIcon";
import CompRegoOpenDateIcon from "@/components/icons/CompRegoOpenDateIcon";
import CompRegoCloseDateIcon from "@/components/icons/CompRegoCloseDateIcon";

import { useSession } from "@/auth.client";
import {
  Dispatch,
  ReactNode,
  SetStateAction,
  Suspense,
  useEffect,
  useReducer,
  useState,
} from "react";
import {
  competitionFilterReducer,
  createFilterState,
  getDisplayMode,
  updateSearchParams,
  type CompetitionFilterAction,
  type CompetitionFilterState,
} from "@/lib/wca/competitions/filterUtils";
import {
  createSearchParams,
  sortOrderValues,
} from "@/lib/wca/competitions/queryUtils";
import useAPI from "@/lib/wca/useAPI";
import { usePermissionsQuery } from "@/lib/hooks/usePermissionsQuery";
import useDebounce from "@/lib/hooks/useDebounce";
import Loading from "@/components/ui/loading";
import { useSearchParams } from "next/navigation";
import { useOnInView } from "react-intersection-observer";
import { TFunction } from "i18next";
import { useT } from "@/lib/i18n/useI18n";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import RegionSelector from "@/components/RegionSelector";
import { getDistanceInKm } from "@/lib/math/geolocation";
import type { GeoCoordinates } from "@/lib/types/geolocation";
import { FormEventSelector } from "@/components/EventSelector";
import EventDropdown from "@/components/EventDropdown";
import { formatDateRange } from "@/lib/dates/format";
import TabMap from "@/components/competitions/TabMap";
import { LuMapPin, LuSearch, LuSettings2 } from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";
import {
  getRegistrationStatus,
  isInProgress,
  type RegistrationStatus,
} from "@/lib/wca/competitions/statusUtils";
import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import { nonFutureCompetitionYears } from "@/lib/wca/data/competitions";
import _ from "lodash";
import NationalChampionshipIcon from "@/components/icons/NationalChampionshipIcon";
import useIsScrolled from "@/lib/hooks/useIsScrolled";
import BackToTopButton from "@/components/BackToTopButton";

const DEBOUNCE_MS = 600;

const COMPETITIONS_PER_PAGE = 50;

// Units offered by the "within X of me" filter. `toKm` converts a radius in that unit to the
// kilometres the distance calculation works in, and each unit carries its own default and step
// so that the two can be tuned independently.
const DISTANCE_UNITS = {
  km: { toKm: 1, defaultRadius: 100, step: 50 },
  mi: { toKm: 1.609344, defaultRadius: 100, step: 50 },
} as const;

type DistanceUnit = keyof typeof DISTANCE_UNITS;

const DEFAULT_DISTANCE_UNIT: DistanceUnit = "km";

const isDistanceUnit = (value: string | null): value is DistanceUnit =>
  value !== null && value in DISTANCE_UNITS;

// Decimal places shown for the resolved coordinates, roughly street-level precision.
const COORDINATE_PRECISION = 4;

const REGISTRATION_STATUS_KEY = [
  {
    status: "all",
    icon: <></>,
    // i18n-tasks-use t("competitions.index.registration_status.all")
    labelKey: "competitions.index.registration_status.all",
  },
  {
    status: "open",
    icon: <CompRegoNotFullOpenGreenIcon />,
    // i18n-tasks-use t("competitions.index.registration_status.open")
    labelKey: "competitions.index.registration_status.open",
  },
  {
    status: "notOpen",
    icon: <CompRegoNotOpenYetGreyIcon />,
    // i18n-tasks-use t("competitions.index.registration_status.not_open")
    labelKey: "competitions.index.registration_status.not_open",
  },
  {
    status: "closed",
    icon: <CompRegoClosedRedIcon />,
    // i18n-tasks-use t("competitions.index.registration_status.closed")
    labelKey: "competitions.index.registration_status.closed",
  },
] as const satisfies {
  status: RegistrationStatus;
  icon: ReactNode;
  labelKey: string;
}[];

type SelectableRegistrationStatus = Exclude<RegistrationStatus, "all">;

export default function CompetitionsPage() {
  return (
    <Suspense fallback={<CompetitionDirectory searchParams={null} />}>
      <FilteredCompetitionDirectory />
    </Suspense>
  );
}

function FilteredCompetitionDirectory() {
  const searchParams = useSearchParams();
  return <CompetitionDirectory searchParams={searchParams} />;
}

function CompetitionDirectory({
  searchParams,
}: {
  searchParams: URLSearchParams | null;
}) {
  const session = useSession();
  const [location, setLocation] = useState<GeoCoordinates>();
  // Purely client side: the registration key doubles as a filter over what is already loaded.
  // Empty means "all": no status is being filtered for.
  const [registrationStatuses, setRegistrationStatuses] = useState<
    SelectableRegistrationStatus[]
  >([]);
  const [distanceUnit, setDistanceUnit] = useState(DEFAULT_DISTANCE_UNIT);
  // Held as a string because that is what NumberInput controls, and it lets the field go
  // empty while the competitor is typing.
  const [radius, setRadius] = useState(
    DISTANCE_UNITS[DEFAULT_DISTANCE_UNIT].defaultRadius.toString(),
  );

  const api = useAPI();

  // Show the filters while the URL resolves, but only fetch results for the actual URL.
  const isLoadingFilters = searchParams === null;
  const [filterState, dispatchFilterState] = useReducer(
    competitionFilterReducer,
    searchParams ?? new URLSearchParams(),
    createFilterState,
  );

  const [debouncedUpdateSearchParams] = useState(() =>
    _.debounce(updateSearchParams, DEBOUNCE_MS),
  );

  useEffect(
    () => () => debouncedUpdateSearchParams.cancel(),
    [debouncedUpdateSearchParams],
  );

  const dispatchFilter = (action: CompetitionFilterAction) => {
    if (isLoadingFilters) return;

    dispatchFilterState(action);
    debouncedUpdateSearchParams(
      new URLSearchParams(searchParams),
      competitionFilterReducer(filterState, action),
      getDisplayMode(searchParams),
    );
  };

  const { isScrolledDown, topSentinelRef } = useIsScrolled({
    scrollThreshold: "100px",
  });

  const { t } = useT();
  const lng = useLocale();

  const canViewAdminDetails = false;

  const debouncedFilterState = useDebounce(filterState, DEBOUNCE_MS);

  const querySearchParams = isLoadingFilters
    ? undefined
    : createSearchParams(debouncedFilterState, canViewAdminDetails);

  const {
    data: rawCompetitionData,
    fetchNextPage: competitionsFetchNextPage,
    isFetching: competitionsIsFetching,
    hasNextPage: hasMoreCompsToLoad,
  } = api.useInfiniteQuery(
    "get",
    "/v0/competition_index",
    {
      params: {
        query: { ...querySearchParams, per_page: COMPETITIONS_PER_PAGE },
      },
    },
    {
      enabled: !isLoadingFilters,
      pageParamName: "page",
      getNextPageParam: (previousPage, allPages) => {
        // Continue until less than a full page of data is fetched,
        // which indicates the very last page.
        if (previousPage.length < COMPETITIONS_PER_PAGE) {
          return undefined;
        }
        return allPages.length + 1;
      },
      initialPageParam: 1,
    },
  );

  const bottomRef = useOnInView((inView) => {
    if (inView && hasMoreCompsToLoad && !competitionsIsFetching) {
      competitionsFetchNextPage();
    }
  });

  const geolocationSupported =
    typeof navigator !== "undefined" && "geolocation" in navigator;

  const requestGeolocationPermission = () => {
    return navigator.geolocation.getCurrentPosition((position) => {
      setLocation(position.coords);
    });
  };

  // Switching unit falls back to that unit's default rather than converting, so that each
  // unit lands on a round number.
  const changeDistanceUnit = (value: string | null) => {
    if (!isDistanceUnit(value)) return;

    setDistanceUnit(value);
    setRadius(DISTANCE_UNITS[value].defaultRadius.toString());
  };

  const loadedCompetitions =
    rawCompetitionData?.pages.flatMap((page) => page) ?? [];

  // An empty or half-typed radius means "no limit yet" rather than "everything is too far away".
  const maxDistanceKm = Number(radius) * DISTANCE_UNITS[distanceUnit].toKm;
  const hasDistanceLimit = maxDistanceKm > 0;

  const competitionsDistanceFiltered =
    location !== undefined && hasDistanceLimit
      ? loadedCompetitions.filter(
          (competition) =>
            getDistanceInKm(location, {
              longitude: competition.longitude_degrees,
              latitude: competition.latitude_degrees,
            }) <= maxDistanceKm,
        )
      : loadedCompetitions;

  const competitionsFiltered =
    registrationStatuses.length === 0
      ? competitionsDistanceFiltered
      : competitionsDistanceFiltered.filter((competition) =>
          registrationStatuses.some(
            (status) => getRegistrationStatus(competition) === status,
          ),
        );

  const showInProgressSection = debouncedFilterState.timeOrder === "present";

  const [inProgressComps, upcomingComps] = _.partition(
    competitionsFiltered,
    (competition) => showInProgressSection && isInProgress(competition),
  );

  // Emphasize the first occurrence of each date label so distinct dates are easier to scan.
  const firstCompetitionIds = new Set(
    _.uniqBy([...inProgressComps, ...upcomingComps], (competition) =>
      formatDateRange(competition.start_date, competition.end_date, lng),
    ).map((competition) => competition.id),
  );

  const loadedCompetitionCount =
    rawCompetitionData?.pages.reduce((total, page) => total + page.length, 0) ??
    0;

  return (
    <VStack gap="0" width="full" position="relative">
      {/* Absolutely positioned so this marker adds neither height nor a gap. */}
      <Box ref={topSentinelRef} position="absolute" />
      <ClientOnly>
        <WhyCompeteCard session={session} />
      </ClientOnly>
      <Card.Root size={{ base: "sm", md: "md" }} width="full">
        <Tabs.Root
          variant="subtle"
          colorPalette="blue"
          defaultValue="list"
          lazyMount
          unmountOnExit
        >
          <Card.Header asChild>
            <Stack
              direction={{ base: "column", md: "row" }}
              justify="space-between"
              align={{ base: "stretch", md: "center" }}
            >
              <Card.Title>
                <HStack gap={3}>
                  <AllCompsIcon
                    fontSize={{ base: "3xl", md: "5xl" }}
                    marginTop="-2"
                  />
                  <Text textStyle={{ base: "h3", md: "h1" }}>
                    {t("competitions.index.all_competitions")}
                  </Text>
                </HStack>
              </Card.Title>
              <Tabs.List inert={isLoadingFilters}>
                <Tabs.Trigger value="list">
                  <ListIcon />
                  {t("competitions.index.list")}
                </Tabs.Trigger>
                <Tabs.Trigger value="map">
                  <MapIcon />
                  {t("competitions.index.map")}
                </Tabs.Trigger>
              </Tabs.List>
            </Stack>
          </Card.Header>
          <Card.Body asChild pb={0} inert={isLoadingFilters}>
            <Collapsible.Root asChild lazyMount>
              <VStack gap="2" borderBottom="black">
                <Box hideBelow="lg" width="full">
                  <FormEventSelector
                    selectedEvents={filterState.selectedEvents}
                    title={t("competitions.index.event")}
                    onEventClick={(eventId) =>
                      dispatchFilter({ type: "toggle_event", eventId })
                    }
                    onClearClick={() =>
                      dispatchFilter({ type: "clear_events" })
                    }
                    onAllClick={() =>
                      dispatchFilter({ type: "select_all_events" })
                    }
                  />
                </Box>
                <SimpleGrid
                  gap="2"
                  width="full"
                  columns={{ base: 1, lg: 2 }}
                  rowGap="0"
                >
                  <EventDropdown
                    hideFrom="lg"
                    title={t("competitions.index.event")}
                    placeholder={t("competitions.index.all_events")}
                    multiple
                    eventList={WCA_EVENT_IDS}
                    selectedEvents={filterState.selectedEvents}
                    clearable
                    onSelectAll={() =>
                      dispatchFilter({ type: "select_all_events" })
                    }
                    onEventsChange={(eventIds) =>
                      dispatchFilter({ type: "set_events", eventIds })
                    }
                  />
                  <RegionSelector
                    t={t}
                    label={t("activerecord.attributes.user.region")}
                    region={filterState.region}
                    onRegionChange={(region) =>
                      dispatchFilter({
                        type: "set_region",
                        region,
                      })
                    }
                  />
                  <Field.Root>
                    <Field.Label>{t("competitions.index.name")}</Field.Label>
                    <InputGroup
                      endElement={
                        <CloseButton
                          size="xs"
                          onClick={() => {
                            dispatchFilter({
                              type: "set_search",
                              search: "",
                            });
                          }}
                        />
                      }
                    >
                      <Input
                        placeholder={t("competitions.index.search")}
                        value={filterState.search}
                        onChange={(e) => {
                          dispatchFilter({
                            type: "set_search",
                            search: e.target.value,
                          });
                        }}
                      />
                    </InputGroup>
                  </Field.Root>
                </SimpleGrid>
                <Stack
                  direction={{ base: "column", md: "row" }}
                  align={{ base: undefined, md: "end" }}
                  justify={{ base: undefined, md: "space-between" }}
                  width="full"
                  gap={{ base: 3, md: undefined }}
                >
                  <RegistrationSelect
                    registrationStatuses={registrationStatuses}
                    setRegistrationStatuses={setRegistrationStatuses}
                    t={t}
                  />

                  <Collapsible.Trigger asChild>
                    <Button
                      variant="outline"
                      width={{ base: "full", md: "auto" }}
                      size={{ base: "sm", md: undefined }}
                    >
                      <Icon>
                        <LuSettings2 />
                      </Icon>{" "}
                      {t("competitions.index.advanced_filters")}
                    </Button>
                  </Collapsible.Trigger>
                </Stack>

                <Collapsible.Content width="full">
                  <VStack gap="4" width="full" align="stretch">
                    <Stack
                      direction={{ base: "column", lg: "row" }}
                      gap="4"
                      width="full"
                      align={{ base: "stretch", lg: "flex-start" }}
                    >
                      <LocationFilter
                        location={location}
                        onLocationChange={setLocation}
                        canSearchAddress={Boolean(session.data)}
                        geolocationSupported={geolocationSupported}
                        onLocateClick={requestGeolocationPermission}
                        radius={radius}
                        onRadiusChange={setRadius}
                        distanceUnit={distanceUnit}
                        onDistanceUnitChange={changeDistanceUnit}
                        t={t}
                      />
                      <Stack
                        direction={{ base: "column", md: "row" }}
                        gap="2"
                        width={{ base: "full", lg: "auto" }}
                      >
                        <DateFilter
                          label={t("competitions.index.from_date")}
                          icon={<CompRegoOpenDateIcon />}
                          isoDate={filterState.customStartDate}
                          max={filterState.customEndDate}
                          onDateChange={(customStartDate) =>
                            dispatchFilter({
                              type: "set_custom_start_date",
                              customStartDate,
                            })
                          }
                        />
                        <DateFilter
                          label={t("competitions.index.to_date")}
                          icon={<CompRegoCloseDateIcon />}
                          isoDate={filterState.customEndDate}
                          min={filterState.customStartDate}
                          onDateChange={(customEndDate) =>
                            dispatchFilter({
                              type: "set_custom_end_date",
                              customEndDate,
                            })
                          }
                        />
                      </Stack>
                    </Stack>
                    <AdvancedFilters
                      filterState={filterState}
                      dispatchFilter={dispatchFilter}
                      t={t}
                    />
                  </VStack>
                </Collapsible.Content>
              </VStack>
            </Collapsible.Root>
          </Card.Body>
          <Card.Body pt={0}>
            <Tabs.Content value="list">
              <Table.ScrollArea>
                <Table.Root
                  size="xs"
                  variant="competitions"
                  borderWidth="2px"
                  stickyHeader
                >
                  <Table.Header bg="bg.muted" hideBelow="md">
                    <Table.Row>
                      <Table.ColumnHeader></Table.ColumnHeader>
                      <Table.ColumnHeader width="1" textAlign="start">
                        {t("competitions.competition_info.date")}
                      </Table.ColumnHeader>
                      <Table.ColumnHeader></Table.ColumnHeader>
                      <Table.ColumnHeader>
                        {t("competitions.competition_info.name")}
                      </Table.ColumnHeader>
                      <Table.ColumnHeader></Table.ColumnHeader>
                      <Table.ColumnHeader hideBelow="lg">
                        {t("competitions.competition_info.location")}
                      </Table.ColumnHeader>
                      <Table.ColumnHeader hideBelow="xl">
                        {t("competitions.competition_info.venue")}
                      </Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {inProgressComps.length > 0 && (
                      <>
                        <TableHeaderRow>
                          {t("competitions.index.titles.in_progress_count", {
                            count: inProgressComps.length,
                          })}
                        </TableHeaderRow>
                        {inProgressComps.map((comp) => (
                          <CompetitionTableRow
                            comp={comp}
                            key={comp.id}
                            isRepeatedDate={!firstCompetitionIds.has(comp.id)}
                          />
                        ))}
                        <TableHeaderRow>
                          {t("competitions.index.titles.upcoming_count", {
                            count: upcomingComps.length,
                          })}
                        </TableHeaderRow>
                      </>
                    )}
                    {filterState.timeOrder === "past" && (
                      <TableHeaderRow>
                        {filterState.selectedYear !== "all_years"
                          ? t("competitions.index.titles.past_count", {
                              year: filterState.selectedYear,
                              count: upcomingComps.length,
                            })
                          : t("competitions.index.titles.past_all_count", {
                              count: upcomingComps.length,
                            })}
                      </TableHeaderRow>
                    )}
                    {upcomingComps.map((comp) => (
                      <CompetitionTableRow
                        comp={comp}
                        key={comp.id}
                        isRepeatedDate={!firstCompetitionIds.has(comp.id)}
                      />
                    ))}
                  </Table.Body>
                </Table.Root>
              </Table.ScrollArea>
              <ListViewFooter
                isLoading={isLoadingFilters || competitionsIsFetching}
                hasMoreCompsToLoad={hasMoreCompsToLoad}
                numCompetitions={competitionsFiltered.length}
                bottomRef={bottomRef}
                t={t}
              />
            </Tabs.Content>
            <Tabs.Content value="map">
              <TabMap
                competitions={competitionsFiltered}
                loadedCompetitionCount={loadedCompetitionCount}
                isLoading={competitionsIsFetching}
                fetchMoreCompetitions={competitionsFetchNextPage}
                hasMoreCompsToLoad={hasMoreCompsToLoad}
              />
            </Tabs.Content>
          </Card.Body>
        </Tabs.Root>
      </Card.Root>

      <BackToTopButton visible={isScrolledDown} />
    </VStack>
  );
}

function LocationFilter({
  location,
  onLocationChange,
  canSearchAddress,
  geolocationSupported,
  onLocateClick,
  radius,
  onRadiusChange,
  distanceUnit,
  onDistanceUnitChange,
  t,
}: {
  location: GeoCoordinates | undefined;
  onLocationChange: (location: GeoCoordinates) => void;
  canSearchAddress: boolean;
  geolocationSupported: boolean;
  onLocateClick: () => void;
  radius: string;
  onRadiusChange: (radius: string) => void;
  distanceUnit: DistanceUnit;
  onDistanceUnitChange: (distanceUnit: string | null) => void;
  t: TFunction;
}) {
  const { step } = DISTANCE_UNITS[distanceUnit];

  const [addressQuery, setAddressQuery] = useState("");

  const api = useAPI();

  const {
    mutate: searchAddress,
    data: foundLocations,
    isError: addressSearchFailed,
    isPending: addressSearchIsPending,
    reset: resetAddressSearch,
  } = api.useMutation("get", "/v1/geocoding/search", {
    onSuccess: ([bestMatch]) => {
      if (bestMatch === undefined) return;

      setAddressQuery(bestMatch.formatted_address);
      onLocationChange(bestMatch);
    },
  });

  const addressNotFound = foundLocations?.length === 0;

  const addressSearchError = addressSearchFailed
    ? t("competitions.index.location_search_failed")
    : addressNotFound && t("competitions.index.location_not_found");

  const submitAddressSearch = () => {
    const trimmedQuery = addressQuery.trim();
    if (trimmedQuery === "") return;

    searchAddress({ params: { query: { q: trimmedQuery } } });
  };

  // The coordinates below the field already say where we are, so the old address would only mislead.
  const locateMe = () => {
    setAddressQuery("");
    resetAddressSearch();
    onLocateClick();
  };

  const formattedLocation = location
    ? `${location.latitude.toFixed(COORDINATE_PRECISION)}, ${location.longitude.toFixed(COORDINATE_PRECISION)}`
    : "";

  const distanceUnitItems = [
    { value: "km", label: t("competitions.index.distance_units.km") },
    { value: "mi", label: t("competitions.index.distance_units.mi") },
  ];

  return (
    <VStack gap="2" width={{ base: "full", md: "sm" }} align="stretch">
      <Field.Root invalid={Boolean(addressSearchError)}>
        <Field.Label>{t("competitions.index.location")}</Field.Label>
        <Group attached width="full">
          <Tooltip
            content={t("competitions.index.location_sign_in_required")}
            showArrow
            openDelay={200}
            disabled={canSearchAddress}
          >
            <Input
              disabled={!canSearchAddress}
              placeholder={t("competitions.index.location_placeholder")}
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAddressSearch()}
            />
          </Tooltip>
          <IconButton
            variant="outline"
            colorPalette="blue"
            aria-label={t("competitions.index.search")}
            disabled={!canSearchAddress}
            loading={addressSearchIsPending}
            onClick={submitAddressSearch}
          >
            <LuSearch />
          </IconButton>
          <ClientOnly>
            {geolocationSupported && (
              <IconButton
                variant="outline"
                colorPalette="blue"
                aria-label={t("competitions.index.use_my_location")}
                onClick={locateMe}
              >
                <LuMapPin />
              </IconButton>
            )}
          </ClientOnly>
        </Group>
        {addressSearchError ? (
          <Field.ErrorText>{addressSearchError}</Field.ErrorText>
        ) : (
          <Field.HelperText>{formattedLocation}</Field.HelperText>
        )}
      </Field.Root>
      <Field.Root>
        <Field.Label>{t("competitions.index.distance")}</Field.Label>
        <HStack gap="2" width="full">
          <NumberInput.Root
            width="full"
            value={radius}
            onValueChange={(e) => onRadiusChange(e.value)}
            min={step}
            step={step}
            disabled={location === undefined}
          >
            <Group attached width="full">
              <NumberInput.DecrementTrigger asChild>
                <Button variant="outline">−{step}</Button>
              </NumberInput.DecrementTrigger>
              <NumberInput.Input textAlign="center" />
              <NumberInput.IncrementTrigger asChild>
                <Button variant="outline">+{step}</Button>
              </NumberInput.IncrementTrigger>
            </Group>
          </NumberInput.Root>
          <SegmentGroup.Root
            value={distanceUnit}
            onValueChange={(e) => onDistanceUnitChange(e.value)}
            disabled={location === undefined}
          >
            <SegmentGroup.Indicator />
            <SegmentGroup.Items items={distanceUnitItems} />
          </SegmentGroup.Root>
        </HStack>
      </Field.Root>
    </VStack>
  );
}

function DateFilter({
  label,
  icon,
  isoDate,
  onDateChange,
  min,
  max,
}: {
  label: string;
  icon: ReactNode;
  isoDate: string | null;
  onDateChange: (isoDate: string | null) => void;
  min?: string | null;
  max?: string | null;
}) {
  return (
    <DatePicker.Root
      width={{ base: "full", md: "3xs" }}
      colorPalette="blue"
      positioning={{ sameWidth: false }}
      value={isoDate ? [parseDate(isoDate)] : []}
      min={min ? parseDate(min) : undefined}
      max={max ? parseDate(max) : undefined}
      // `valueAsString` is localised for display; the DateValue stringifies to ISO 8601.
      onValueChange={(details) =>
        onDateChange(details.value[0]?.toString() ?? null)
      }
    >
      <DatePicker.Label>{label}</DatePicker.Label>
      <DatePicker.Control>
        <DatePicker.Input />
        <DatePicker.IndicatorGroup>
          <DatePicker.ClearTrigger />
          <DatePicker.Trigger>{icon}</DatePicker.Trigger>
        </DatePicker.IndicatorGroup>
      </DatePicker.Control>
      <Portal>
        <DatePicker.Positioner>
          <DatePicker.Content>
            <DatePicker.View view="day">
              <DatePicker.Header />
              <DatePicker.DayTable />
            </DatePicker.View>
            <DatePicker.View view="month">
              <DatePicker.Header />
              <DatePicker.MonthTable />
            </DatePicker.View>
            <DatePicker.View view="year">
              <DatePicker.Header />
              <DatePicker.YearTable />
            </DatePicker.View>
          </DatePicker.Content>
        </DatePicker.Positioner>
      </Portal>
    </DatePicker.Root>
  );
}

function AdvancedFilters({
  filterState,
  dispatchFilter,
  t,
}: {
  filterState: CompetitionFilterState;
  dispatchFilter: Dispatch<CompetitionFilterAction>;
  t: TFunction;
}) {
  const { data: permissions } = usePermissionsQuery();

  const timeOrderItems = [
    { value: "present", label: t("competitions.index.present") },
    {
      value: "recent",
      label: t("competitions.index.recent"),
    },
    { value: "past", label: t("competitions.index.past") },
  ];

  const changeTimeOrder = (value: string | null) => {
    if (!value) return;
    dispatchFilter({
      type: "set_time_order",
      timeOrder: value,
    });
  };

  return (
    <Stack
      direction={{ base: "column", lg: "row" }}
      gap="4"
      width="full"
      align={{ base: "stretch", lg: "flex-end" }}
      flexWrap="wrap"
    >
      <Field.Root width="auto">
        <Field.Label>{t("competitions.index.state")}</Field.Label>
        <SegmentGroup.Root
          hideBelow="md"
          value={filterState.timeOrder}
          onValueChange={(e) => changeTimeOrder(e.value)}
        >
          <SegmentGroup.Indicator />
          <SegmentGroup.Items items={timeOrderItems} />
        </SegmentGroup.Root>
        <NativeSelect.Root hideFrom="md">
          <NativeSelect.Field
            value={filterState.timeOrder}
            onChange={(e) => changeTimeOrder(e.target.value)}
          >
            {timeOrderItems.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Field.Root>

      {filterState.timeOrder === "past" && (
        <Field.Root width={{ base: "full", lg: "3xs" }}>
          <Field.Label>{t("media.media_table.year")}</Field.Label>
          <NativeSelect.Root>
            <NativeSelect.Field
              value={filterState.selectedYear.toString()}
              onChange={(e) =>
                dispatchFilter({
                  type: "set_selected_year",
                  selectedYear: Number(e.target.value) || "all_years",
                })
              }
            >
              <option value="all_years">
                {t("competitions.index.all_years")}
              </option>
              {nonFutureCompetitionYears.toReversed().map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
      )}

      <SortOrderSelect
        value={filterState.sort}
        onChange={(v) => dispatchFilter({ type: "set_sort_order", sort: v })}
        t={t}
      />

      <Checkbox.Root
        width="auto"
        minHeight="10"
        checked={filterState.shouldIncludeCancelled}
        onCheckedChange={(e) =>
          dispatchFilter({
            type: "set_should_include_cancelled",
            shouldIncludeCancelled: Boolean(e.checked),
          })
        }
      >
        <Checkbox.HiddenInput />
        <Checkbox.Control />
        <Checkbox.Label>
          {t("competitions.index.show_cancelled")}
        </Checkbox.Label>
      </Checkbox.Root>
      <Checkbox.Root
        width="auto"
        minHeight="10"
        checked={filterState.shouldShowChampionshipOnly}
        onCheckedChange={(e) =>
          dispatchFilter({
            type: "set_championship_only",
            shouldShowChampionshipOnly: Boolean(e.checked),
          })
        }
      >
        <Checkbox.HiddenInput />
        <Checkbox.Control />
        <Checkbox.Label>
          <HStack gap={2} align="center">
            {t("competitions.index.championship_only")}
            <NationalChampionshipIcon />
          </HStack>
        </Checkbox.Label>
      </Checkbox.Root>
      {permissions?.canSeeAdminCompetitions() && (
        <Switch.Root
          minHeight="10"
          onCheckedChange={() =>
            window.open(
              "https://classic.worldcubeassociation.org/competitions?show_admin_details=yes",
              "_blank",
              "noopener",
            )
          }
        >
          <Switch.HiddenInput />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>{t("competitions.index.use_admin_view")}</Switch.Label>
        </Switch.Root>
      )}
    </Stack>
  );
}

function TableHeaderRow({
  children,
  colSpan = 7,
}: {
  children: ReactNode;
  colSpan?: number;
}) {
  return (
    <Table.Row cursor="default">
      <Table.Cell
        colSpan={colSpan}
        // overrides the default highlighting behavior
        _hover={{ bg: "bg", _odd: { bg: "bg.subtle" } }}
      >
        <Heading textStyle="tableSection" textAlign="center">
          {children}
        </Heading>
      </Table.Cell>
    </Table.Row>
  );
}

function ListViewFooter({
  isLoading,
  hasMoreCompsToLoad,
  numCompetitions,
  bottomRef,
  t,
}: {
  isLoading: boolean;
  hasMoreCompsToLoad: boolean;
  numCompetitions: number;
  bottomRef: (node?: Element | null) => void;
  t: TFunction;
}) {
  if (isLoading) {
    return (
      <Box textAlign="center" width="full">
        <Loading />
      </Box>
    );
  }

  if (!hasMoreCompsToLoad) {
    return (
      numCompetitions > 0 && (
        <Box textAlign="center" width="full">
          {t("competitions.index.no_more_comps")}
        </Box>
      )
    );
  }

  return <Box ref={bottomRef} />;
}

function SortOrderSelect({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  t: TFunction;
}) {
  const values = createListCollection({
    items: sortOrderValues.map(({ value, key }) => ({
      value: value,
      // i18n-tasks-use t("competitions.index.sort.start_date_asc")
      // i18n-tasks-use t("competitions.index.sort.start_date_desc")
      // i18n-tasks-use t("competitions.index.sort.end_date_asc")
      // i18n-tasks-use t("competitions.index.sort.end_date_desc")
      // i18n-tasks-use t("competitions.index.sort.name_asc")
      // i18n-tasks-use t("competitions.index.sort.name_desc")
      // i18n-tasks-use t("competitions.index.sort.announced_at_asc")
      // i18n-tasks-use t("competitions.index.sort.announced_at_desc")
      label: t(`competitions.index.sort.${key}`),
    })),
  });

  return (
    <Select.Root
      collection={values}
      value={[value]}
      onValueChange={(item) => onChange(item.value[0])}
      variant="outline"
      width="auto"
      minWidth="xs"
    >
      <Select.HiddenSelect />
      <Select.Label>{t("competitions.index.sort.order")}</Select.Label>

      <Select.Control>
        <Select.Trigger>
          <Select.ValueText />
        </Select.Trigger>
        <Select.IndicatorGroup>
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>

      <Select.Positioner>
        <Select.Content>
          {values.items.length > 0 &&
            values.items.map((item) => (
              <Select.Item key={item.value} item={item}>
                {item.label}
              </Select.Item>
            ))}
        </Select.Content>
      </Select.Positioner>
    </Select.Root>
  );
}

function RegistrationSelect({
  registrationStatuses,
  setRegistrationStatuses,
  t,
}: {
  registrationStatuses: SelectableRegistrationStatus[];
  setRegistrationStatuses: Dispatch<
    SetStateAction<SelectableRegistrationStatus[]>
  >;
  t: TFunction;
}) {
  const isChecked = (status: RegistrationStatus) =>
    status === "all"
      ? registrationStatuses.length === 0
      : registrationStatuses.includes(status);

  const toggleStatus = (status: RegistrationStatus) =>
    setRegistrationStatuses((current) => {
      if (status === "all") {
        return [];
      }

      const next = _.xor(current, [status]);

      // Ticking every individual status is the same as not filtering at all.
      return next.length === REGISTRATION_STATUS_KEY.length - 1 ? [] : next;
    });

  return (
    <Stack>
      <Text fontWeight="bold">{t("competitions.index.registration_key")}</Text>
      {/* Currently disabled until we have accepted registrations as part of the API https://github.com/thewca/worldcubeassociation.org/pull/15651 */}
      {/* full: <CompRegoFullButOpenOrangeIcon /> */}
      <ButtonGroup
        attached
        bg="bg.muted"
        rounded="l2"
        shadow="inset"
        role="group"
        aria-label={t("competitions.index.registration_key")}
      >
        {REGISTRATION_STATUS_KEY.map(({ status, icon, labelKey }) => (
          <Button
            key={status}
            variant="ghost"
            fontWeight="normal"
            color="fg"
            aria-pressed={isChecked(status)}
            onClick={() => toggleStatus(status)}
            _pressed={{
              bg: { _light: "bg", _dark: "bg.emphasized" },
              shadow: "sm",
            }}
          >
            <Stack
              direction="row"
              gap={{ base: 1.5, md: 3 }}
              fontSize={{ base: "2xs", sm: "xs", md: "sm" }}
              align="center"
            >
              {icon} {t(labelKey)}
            </Stack>
          </Button>
        ))}
      </ButtonGroup>
    </Stack>
  );
}
