import {
  Card,
  FormatNumber,
  Heading,
  Link,
  SimpleGrid,
  Text,
  Stat,
  Wrap,
  Button,
} from "@chakra-ui/react";
import BookmarkIcon from "@/components/icons/BookmarkIcon";
import CompRegoOpenDateIcon from "@/components/icons/CompRegoOpenDateIcon";
import LocationIcon from "@/components/icons/LocationIcon";
import CountryMap from "@/components/CountryMap";
import CompetitorsIcon from "@/components/icons/CompetitorsIcon";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";
import { getT } from "@/lib/i18n/get18n";
import CurrencyValue from "@/components/CurrencyValue";
import PaymentIcon from "@/components/icons/PaymentIcon";
import SpotsLeftIcon from "@/components/icons/SpotsLeftIcon";
import SpectatorsIcon from "@/components/icons/SpectatorsIcon";
import OnTheSpotRegistrationIcon from "@/components/icons/OnTheSpotRegistrationIcon";
import { LabelledEventIcon } from "@/components/EventIcon";
import { ChakraMarkdown } from "@/components/Markdown";
import VenueIcon from "@/components/icons/VenueIcon";
import MapIcon from "@/components/icons/MapIcon";
import DetailsIcon from "@/components/icons/DetailsIcon";
import {
  RegistrationDate,
  RegistrationGrid,
  RegistrationStat,
} from "@/components/competitions/RegistrationStats";
import RefundPolicyText from "@/components/competitions/RefundPolicyText";
import BookmarkButton from "@/components/competitions/BookmarkButton";
import { hasNotPassed, hasPassed } from "@/lib/wca/dates";
import { connection } from "next/server";
import { googleMapsPlaceUrl } from "@/lib/wca/maps";
import { formatDateRange } from "@/lib/dates/format";
import type { ReactNode } from "react";
import NextLink from "next/link";
import { LuArrowRight } from "react-icons/lu";
import { route } from "nextjs-routes";

export async function VenueDetailsCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = await getT();

  const { address, latitude_degrees, longitude_degrees } =
    competitionInfo.location;

  const addressMapUrl =
    latitude_degrees !== null && longitude_degrees !== null
      ? googleMapsPlaceUrl(latitude_degrees, longitude_degrees)
      : undefined;

  return (
    <Card.Root width="inherit">
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.competition_form.labels.venue.details")}
        </Card.Title>
        {/* Sized against the card rather than the viewport: the card is narrow on a phone,
            but also in a narrow desktop column, and both want one column. A flex basis
            (unlike SimpleGrid's `minmax()` minimum) can still shrink below 3xs. */}
        <Wrap gap="4">
          <Stat.Root variant="competition" flexBasis="3xs" flexGrow="1">
            <Stat.Label>
              <VenueIcon />
              {t("competitions.competition_info.venue")}
            </Stat.Label>
            <ChakraMarkdown paragraphAs={Stat.ValueText}>
              {competitionInfo.location.name}
            </ChakraMarkdown>
          </Stat.Root>

          <Stat.Root variant="competition" flexBasis="3xs" flexGrow="1">
            <Stat.Label>
              <MapIcon />
              {t("competitions.competition_info.address")}
            </Stat.Label>
            <Stat.ValueText>
              {addressMapUrl ? (
                <Link
                  href={addressMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {address}
                </Link>
              ) : (
                address
              )}
            </Stat.ValueText>
          </Stat.Root>

          {competitionInfo.location.details && (
            <Stat.Root variant="competition" flexBasis="3xs" flexGrow="1">
              <Stat.Label>
                <DetailsIcon />
                {t("competitions.competition_info.details")}
              </Stat.Label>
              <ChakraMarkdown paragraphAs={Stat.ValueText}>
                {competitionInfo.location.details}
              </ChakraMarkdown>
            </Stat.Root>
          )}
        </Wrap>
      </Card.Body>
    </Card.Root>
  );
}

export async function AdditionalInformationCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = await getT();

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.competition_info.information")}
        </Card.Title>
        <ChakraMarkdown
          paragraphAs={Card.Description}
          imageProps={{ maxW: { base: "full", md: "sm" } }}
          listProps={{ textStyle: "body" }}
          textStyle="body"
          linkProps={{ fontSize: "inherit" }}
        >
          {competitionInfo.information}
        </ChakraMarkdown>
      </Card.Body>
    </Card.Root>
  );
}

export async function RefundPolicyCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = await getT();

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.competition_info.refund_policy")}
        </Card.Title>
        <Card.Description>
          <RefundPolicyText
            refundPolicyPercent={
              competitionInfo.registration_info.refund_policy.percent
            }
            refundPolicyLimitDate={
              competitionInfo.registration_info.refund_policy.limit_date
            }
          />
        </Card.Description>
      </Card.Body>
    </Card.Root>
  );
}

function getCompetitorStat({
  competitionInfo,
  registrationNotYetOpen,
  registrationClosed,
  t,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
  registrationNotYetOpen: boolean;
  registrationClosed: boolean;
  t: TFunction;
}): { label: string; value: ReactNode } {
  const competitorsWithResultsCount =
    competitionInfo.competitors_with_results_count;
  const { competitor_limit: competitorLimit, spots_left: spotsLeft } =
    competitionInfo.registration_info;

  if (competitorsWithResultsCount != null) {
    return {
      label: t("competitions.nav.menu.competitors"),
      value: <FormatNumber value={competitorsWithResultsCount} />,
    };
  }

  if (spotsLeft == null || competitorLimit == null) {
    return {
      label: t("competitions.competition_info.competitor_limit"),
      value: t("competitions.competition_info.no_competitor_limit"),
    };
  }

  if (registrationNotYetOpen) {
    return {
      label: t("competitions.competition_info.competitor_limit"),
      value: <FormatNumber value={competitorLimit} />,
    };
  }

  const registeredCount = competitorLimit - Math.max(spotsLeft, 0);

  if (registrationClosed) {
    return {
      label: t("competitions.nav.menu.competitors"),
      value: <FormatNumber value={registeredCount} />,
    };
  }

  return {
    label: t("competitions.my_competitions_table.registrations"),
    value: (
      <>
        <FormatNumber value={registeredCount} />
        {/* Escape character for "/" */}
        <span>&#47;</span>
        <FormatNumber value={competitorLimit} />
      </>
    ),
  };
}

export async function RegistrationCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = await getT();

  const registrationInfo = competitionInfo.registration_info;

  await connection();
  const registrationNotYetOpen = hasNotPassed(registrationInfo.opens_at);
  const registrationClosed = hasPassed(registrationInfo.closes_at);

  const spotsLeft = registrationInfo.spots_left;
  const competitorStat = getCompetitorStat({
    competitionInfo,
    registrationNotYetOpen,
    registrationClosed,
    t,
  });
  const showWaitingList =
    spotsLeft !== null &&
    spotsLeft <= 0 &&
    !registrationNotYetOpen &&
    !registrationClosed;

  const guestEntryFee = registrationInfo.fees.guests_entry_lowest_denomination;
  const guestEntryStatus = registrationInfo.guest_entry_status;
  const hasPaidGuestEntry = guestEntryFee !== null && guestEntryFee > 0;
  const showGuestEntryFee =
    hasPaidGuestEntry ||
    (guestEntryFee !== null && guestEntryStatus !== "unclear");
  const statColumns = showGuestEntryFee
    ? { base: 1, _containerSm: 2, _containerLg: 4 }
    : { base: 1, _containerSm: 3 };

  return (
    <Card.Root width="full">
      <Card.Body containerType="inline-size">
        <Card.Title textStyle="s4">
          {t("competitions.nav.menu.registration")}
        </Card.Title>
        <RegistrationGrid columns={statColumns}>
          <RegistrationStat
            icon={<PaymentIcon />}
            label={t("competitions.competition_info.base_fee")}
          >
            <CurrencyValue
              lowestDenomination={
                registrationInfo.fees.base_entry_lowest_denomination
              }
              currencyCode={registrationInfo.fees.currency_code}
            />
          </RegistrationStat>

          <RegistrationStat
            icon={<SpotsLeftIcon />}
            label={competitorStat.label}
          >
            {competitorStat.value}
          </RegistrationStat>

          {showGuestEntryFee && (
            <RegistrationStat
              icon={<SpectatorsIcon />}
              label={t("competitions.competition_info.guest_fee")}
            >
              {hasPaidGuestEntry ? (
                <CurrencyValue
                  lowestDenomination={guestEntryFee}
                  currencyCode={registrationInfo.fees.currency_code}
                />
              ) : (
                t(
                  `competitions.competition_info.guests_free.${guestEntryStatus}`,
                )
              )}
            </RegistrationStat>
          )}

          {showWaitingList ? (
            <RegistrationStat
              icon={<CompetitorsIcon />}
              label={t("competitions.competition_info.waiting_list_size")}
            >
              <FormatNumber value={registrationInfo.waiting_list_count} />
            </RegistrationStat>
          ) : (
            <RegistrationStat
              icon={<OnTheSpotRegistrationIcon />}
              label={t("competitions.competition_info.on_the_spot")}
            >
              {registrationInfo.on_the_spot_registration
                ? t("simple_form.yes")
                : t("simple_form.no")}
            </RegistrationStat>
          )}
        </RegistrationGrid>

        <RegistrationGrid>
          <RegistrationDate isoDateTime={registrationInfo.opens_at}>
            {t("competitions.competition_info.registration_opens")}
          </RegistrationDate>
          <RegistrationDate isoDateTime={registrationInfo.closes_at}>
            {t("competitions.competition_info.registration_closes")}
          </RegistrationDate>
          <RegistrationDate
            isoDateTime={registrationInfo.event_change_deadline}
          >
            {t("competitions.competition_info.event_change_deadline")}
          </RegistrationDate>
          <RegistrationDate
            isoDateTime={registrationInfo.waiting_list_deadline}
          >
            {t("competitions.competition_info.waiting_list_deadline")}
          </RegistrationDate>
        </RegistrationGrid>
      </Card.Body>
    </Card.Root>
  );
}

export async function EventCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = await getT();

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.competition_info.events")}
        </Card.Title>
        <Wrap gap="4">
          {competitionInfo.events.event_ids.map((event_id) => (
            <LabelledEventIcon
              key={event_id}
              eventId={event_id}
              boxSize="8"
              color={
                event_id === competitionInfo.events.main_event_id
                  ? "green.solid"
                  : "currentColor"
              }
              t={t}
            />
          ))}
        </Wrap>
      </Card.Body>
    </Card.Root>
  );
}

export function InfoCard({
  competitionInfo,
  bookmark,
  t,
  lng,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
  bookmark?: components["schemas"]["CompetitionBookmark"];
  t: TFunction;
  lng: string;
}) {
  return (
    <Card.Root>
      <Card.Body>
        <Heading textStyle="h2" overflowWrap="anywhere">
          {competitionInfo.name}
          {bookmark && (
            <BookmarkButton
              competitionId={competitionInfo.id}
              initialBookmark={bookmark}
              verticalAlign="20%"
              ms="2"
            />
          )}
        </Heading>

        <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
          <Stat.Root variant="competition">
            <Stat.Label>
              <CompRegoOpenDateIcon />
              {t("competitions.competition_info.date")}
            </Stat.Label>
            <Stat.ValueText>
              {competitionInfo.start_date &&
                competitionInfo.end_date &&
                formatDateRange(
                  competitionInfo.start_date,
                  competitionInfo.end_date,
                  lng,
                )}
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <LocationIcon />
              {t("competitions.competition_info.location")}
            </Stat.Label>
            {/* City and country overflowed a narrow card on one line; wrapping drops the
                country onto its own row exactly when it no longer fits. */}
            <Stat.ValueText flexWrap="wrap">
              <Text>{competitionInfo.location.city}, </Text>
              <CountryMap
                code={competitionInfo.location.country_iso2}
                t={t}
                fontWeight="bold"
              />
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <CompetitorsIcon />
              {t("competitions.competition_info.competitor_limit")}
            </Stat.Label>
            <Stat.ValueText>
              {competitionInfo.registration_info.competitor_limit === null ? (
                t("competitions.competition_info.no_competitor_limit")
              ) : (
                <FormatNumber
                  value={competitionInfo.registration_info.competitor_limit}
                />
              )}
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <BookmarkIcon />
              {t("competitions.competition_info.number_of_bookmarks")}
            </Stat.Label>
            <Stat.ValueText>
              <FormatNumber value={competitionInfo.number_of_bookmarks} />
            </Stat.ValueText>
          </Stat.Root>
        </SimpleGrid>
        <Button hideFrom="md" asChild>
          <NextLink
            href={route({
              pathname: "/competitions/[competitionId]/schedule",
              query: { competitionId: competitionInfo.id },
            })}
          >
            {t("competitions.competition_info.view_schedule")}
            <LuArrowRight />
          </NextLink>
        </Button>
      </Card.Body>
    </Card.Root>
  );
}
