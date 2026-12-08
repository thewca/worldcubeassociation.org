import {
  Badge,
  Box,
  Button,
  Card,
  FormatNumber,
  Heading,
  Link,
  Separator,
  SimpleGrid,
  Text,
  Stat,
  Wrap,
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
import CompRegoCloseDateIcon from "@/components/icons/CompRegoCloseDateIcon";
import { LabelledEventIcon } from "@/components/EventIcon";
import { ChakraMarkdown } from "@/components/Markdown";
import VenueIcon from "@/components/icons/VenueIcon";
import MapIcon from "@/components/icons/MapIcon";
import ExternalLinkIcon from "@/components/icons/ExternalLinkIcon";
import WcaDocsIcon from "@/components/icons/WcaDocsIcon";
import DetailsIcon from "@/components/icons/DetailsIcon";
import LocalDateTime from "@/components/LocalDateTime";
import RefundPolicyText from "@/components/competitions/RefundPolicyText";
import BookmarkButton from "@/components/competitions/BookmarkButton";
import RailsLink from "@/components/RailsLink";
import { hasNotPassed, hasPassed } from "@/lib/wca/dates";
import { connection } from "next/server";
import { googleMapsPlaceUrl } from "@/lib/wca/maps";

function formatDateRange(start: Date, end: Date): string {
  const sameDay = start.toDateString() === end.toDateString();

  // Formatters
  const dayFormatter = new Intl.DateTimeFormat("en-US", { day: "numeric" });
  const monthDayFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });
  const fullFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (sameDay) {
    return fullFormatter.format(start);
  }

  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();

  if (sameMonth && sameYear) {
    return `${monthDayFormatter.format(start)} - ${dayFormatter.format(end)}, ${start.getFullYear()}`;
  }

  if (sameYear) {
    return `${monthDayFormatter.format(start)} - ${monthDayFormatter.format(end)}, ${start.getFullYear()}`;
  }

  return `${fullFormatter.format(start)} - ${fullFormatter.format(end)}`;
}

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
          imageProps={{ maxW: "full" }}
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

export async function RegistrationCard({
  competitionInfo,
  columns = 2,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
  columns?: number;
}) {
  const { t } = await getT();

  const registrationInfo = competitionInfo.registration_info;
  const competitorLimit = registrationInfo.competitor_limit;

  await connection();
  const registrationNotYetOpen = hasNotPassed(registrationInfo.opens_at);
  const registrationClosed = hasPassed(registrationInfo.closes_at);

  const spotsLeft = registrationInfo.spots_left;
  const hasRegistrations = registrationInfo.accepted_registration_count > 0;
  const showCompetitorCount =
    hasRegistrations ||
    (registrationInfo.external_registration_page === null &&
      !registrationNotYetOpen);
  const hasCompetitorLimit = competitorLimit !== null;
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

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.nav.menu.registration")}
        </Card.Title>
        <SimpleGrid columns={columns} gap="4">
          <Stat.Root variant="competition">
            <Stat.Label>
              <PaymentIcon />
              {t(
                "competitions.competition_form.labels.entry_fees.base_entry_fee",
              )}
            </Stat.Label>
            <Stat.ValueText>
              <CurrencyValue
                lowestDenomination={
                  registrationInfo.fees.base_entry_lowest_denomination
                }
                currencyCode={registrationInfo.fees.currency_code}
              />
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <SpotsLeftIcon />
              {showCompetitorCount
                ? t("competitions.nav.menu.competitors")
                : t("competitions.competition_info.competitor_limit")}
            </Stat.Label>
            <Stat.ValueText>
              {showCompetitorCount ? (
                <>
                  <FormatNumber
                    value={registrationInfo.accepted_registration_count}
                  />
                  {hasCompetitorLimit && (
                    <>
                      <span>&#47;</span>
                      <FormatNumber value={competitorLimit} />
                    </>
                  )}
                </>
              ) : hasCompetitorLimit ? (
                <FormatNumber value={competitorLimit} />
              ) : (
                t("competitions.competition_info.no_competitor_limit")
              )}
            </Stat.ValueText>
          </Stat.Root>

          {showGuestEntryFee && (
            <Stat.Root variant="competition">
              <Stat.Label>
                <SpectatorsIcon />
                {t(
                  "competitions.competition_form.labels.entry_fees.guest_entry_fee",
                )}
              </Stat.Label>
              <Stat.ValueText>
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
              </Stat.ValueText>
            </Stat.Root>
          )}

          {showWaitingList ? (
            <Stat.Root variant="competition">
              <Stat.Label>
                <CompetitorsIcon />
                {t("competitions.competition_info.waiting_list_size")}
              </Stat.Label>
              <Stat.ValueText>
                <FormatNumber value={registrationInfo.waiting_list_count} />
              </Stat.ValueText>
            </Stat.Root>
          ) : (
            <Stat.Root variant="competition">
              <Stat.Label>
                <OnTheSpotRegistrationIcon />
                {t(
                  "competitions.competition_form.labels.registration.allow_on_the_spot",
                )}
              </Stat.Label>
              <Stat.ValueText>
                {registrationInfo.on_the_spot_registration
                  ? t("simple_form.yes")
                  : t("simple_form.no")}
              </Stat.ValueText>
            </Stat.Root>
          )}

          <Stat.Root variant="competition">
            <Stat.Label>
              <CompRegoOpenDateIcon />
              {t(
                "competitions.competition_form.labels.registration.opening_date_time",
              )}
            </Stat.Label>
            <Stat.ValueText>
              {registrationInfo.opens_at && (
                <LocalDateTime isoDateTime={registrationInfo.opens_at} />
              )}
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <CompRegoCloseDateIcon />
              {t(
                "competitions.competition_form.labels.registration.closing_date_time",
              )}
            </Stat.Label>
            <Stat.ValueText>
              {registrationInfo.closes_at && (
                <LocalDateTime isoDateTime={registrationInfo.closes_at} />
              )}
            </Stat.ValueText>
          </Stat.Root>
        </SimpleGrid>
        <Separator />
        <Heading as="h3" textStyle="s4">
          {t("competitions.competition_info.refund_policy")}
        </Heading>
        <Card.Description>
          <RefundPolicyText
            refundPolicyPercent={registrationInfo.refund_policy.percent}
            refundPolicyLimitDate={registrationInfo.refund_policy.limit_date}
          />
        </Card.Description>
      </Card.Body>
    </Card.Root>
  );
}

export function InfoCard({
  competitionInfo,
  bookmark,
  userId,
  registrationStatus,
  t,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
  bookmark?: components["schemas"]["CompetitionBookmark"];
  userId?: number;
  registrationStatus?: "upcoming" | "open" | "closed" | "completed";
  t: TFunction;
}) {
  const { address, details, latitude_degrees, longitude_degrees } =
    competitionInfo.location;
  const addressMapUrl =
    latitude_degrees !== null && longitude_degrees !== null
      ? googleMapsPlaceUrl(latitude_degrees, longitude_degrees)
      : undefined;
  const isCompetitionStaff = competitionInfo.organization_team.some(
    (member) =>
      member.id === userId &&
      member.roles.some(
        (role) =>
          role === "organizer" ||
          role === "lead_organizer" ||
          role === "delegate" ||
          role === "lead_delegate" ||
          role === "junior_delegate" ||
          role === "trainee_delegate",
      ),
  );
  const registrationInfo = competitionInfo.registration_info;
  const competitorLimit = registrationInfo.competitor_limit;
  const showAcceptedRegistrationCount =
    registrationInfo.accepted_registration_count > 0 ||
    registrationInfo.external_registration_page === null;
  const hasPostedResults = competitionInfo.status === "results_posted";
  const showCompetitorCount =
    registrationStatus === "completed" && hasPostedResults;
  const registrationIsClosed =
    registrationStatus === "closed" ||
    (registrationStatus === "completed" && !hasPostedResults);
  const contactFormHref = `/contact?${new URLSearchParams({
    contactRecipient: "competition",
    competitionId: competitionInfo.id,
  })}`;

  return (
    <Card.Root>
      <Card.Body>
        <Box display="flow-root">
          {bookmark && (
            <Box float="inline-end" ms="4">
              <BookmarkButton
                competitionId={competitionInfo.id}
                initialBookmark={bookmark}
              />
            </Box>
          )}
          <Heading textStyle="h2" overflowWrap="anywhere">
            {competitionInfo.name}
          </Heading>
        </Box>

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
                  new Date(competitionInfo.start_date),
                  new Date(competitionInfo.end_date),
                )}
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <LocationIcon />
              {t("competitions.competition_info.location")}
            </Stat.Label>
            <Stat.ValueText flexWrap="wrap">
              <Text>{competitionInfo.location.city}, </Text>
              <CountryMap
                code={competitionInfo.location.country_iso2}
                t={t}
                fontWeight="bold"
              />
            </Stat.ValueText>
          </Stat.Root>

          {registrationStatus && (
            <Stat.Root variant="competition">
              <Stat.Label>
                {showCompetitorCount ? (
                  <CompetitorsIcon />
                ) : registrationIsClosed ? (
                  <CompRegoCloseDateIcon />
                ) : (
                  <CompRegoOpenDateIcon />
                )}
                {t(
                  showCompetitorCount
                    ? "competitions.nav.menu.competitors"
                    : "competitions.nav.menu.registration",
                )}
              </Stat.Label>
              <Stat.ValueText>
                {registrationStatus === "upcoming" ? (
                  <>
                    <Text as="span">
                      {t(
                        "competitions.competition_form.labels.registration.opening_date_time",
                      )}
                      :{" "}
                      {registrationInfo.opens_at && (
                        <LocalDateTime
                          isoDateTime={registrationInfo.opens_at}
                        />
                      )}
                    </Text>
                    <br />
                    <Text as="span">
                      {t("competitions.competition_info.competitor_limit")}:{" "}
                      {competitorLimit !== null ? (
                        <FormatNumber value={competitorLimit} />
                      ) : (
                        t("competitions.competition_info.no_competitor_limit")
                      )}
                    </Text>
                  </>
                ) : registrationStatus === "open" ? (
                  <>
                    <Badge colorPalette="green" variant="subtle" me="2">
                      {t("competitions.index.registration_status.open")}
                    </Badge>
                    {showAcceptedRegistrationCount ? (
                      <>
                        <FormatNumber
                          value={registrationInfo.accepted_registration_count}
                        />
                        {competitorLimit !== null && (
                          <>
                            {" / "}
                            <FormatNumber value={competitorLimit} />
                          </>
                        )}
                      </>
                    ) : (
                      competitorLimit !== null && (
                        <>
                          <br />
                          <Text as="span">
                            {t(
                              "competitions.competition_info.competitor_limit",
                            )}
                            : <FormatNumber value={competitorLimit} />
                          </Text>
                        </>
                      )
                    )}
                  </>
                ) : registrationIsClosed ? (
                  <Badge colorPalette="red" variant="subtle">
                    {t("competitions.index.registration_status.closed")}
                  </Badge>
                ) : (
                  <FormatNumber
                    value={registrationInfo.accepted_registration_count}
                  />
                )}
                {registrationStatus !== "completed" &&
                  registrationInfo.on_the_spot_registration && (
                    <>
                      <br />
                      <Text as="span" fontWeight="normal">
                        {t(
                          "competitions.competition_form.labels.registration.allow_on_the_spot",
                        )}
                        : {t("simple_form.yes")}
                      </Text>
                    </>
                  )}
              </Stat.ValueText>
            </Stat.Root>
          )}

          <Stat.Root variant="competition">
            <Stat.Label>
              <VenueIcon />
              {t("competitions.competition_info.venue")}
            </Stat.Label>
            <ChakraMarkdown paragraphAs={Stat.ValueText}>
              {competitionInfo.location.name}
            </ChakraMarkdown>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              <MapIcon />
              {t("competitions.competition_info.address")}
            </Stat.Label>
            <Stat.ValueText>
              {addressMapUrl && address ? (
                <Link
                  href={addressMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {address}
                  <ExternalLinkIcon flexShrink="0" />
                </Link>
              ) : (
                address
              )}
            </Stat.ValueText>
          </Stat.Root>

          <Stat.Root variant="competition">
            <Stat.Label>
              {t("competitions.competition_info.contact")}
            </Stat.Label>
            <Stat.ValueText>
              <RailsLink href={contactFormHref}>
                {t("competitions.competition_info.organization_team")}
              </RailsLink>
            </Stat.ValueText>
          </Stat.Root>

          {details && (
            <Stat.Root variant="competition">
              <Stat.Label>
                <DetailsIcon />
                {t("competitions.competition_info.details")}
              </Stat.Label>
              <ChakraMarkdown paragraphAs={Stat.ValueText}>
                {details}
              </ChakraMarkdown>
            </Stat.Root>
          )}

          {isCompetitionStaff && (
            <Stat.Root variant="competition">
              <Stat.Label>
                <BookmarkIcon />
                {t("competitions.competition_info.number_of_bookmarks")}
              </Stat.Label>
              <Stat.ValueText>
                <FormatNumber value={competitionInfo.number_of_bookmarks} />
              </Stat.ValueText>
            </Stat.Root>
          )}
        </SimpleGrid>

        <Heading as="h3" textStyle="s4">
          {t("competitions.competition_info.events")}
        </Heading>
        <Wrap gap="4">
          {competitionInfo.events.event_ids.map((eventId) => (
            <LabelledEventIcon
              key={eventId}
              eventId={eventId}
              boxSize="8"
              color={
                eventId === competitionInfo.events.main_event_id
                  ? "green.solid"
                  : "currentColor"
              }
              t={t}
            />
          ))}
        </Wrap>

        <Button variant="outline" colorPalette="blue" asChild>
          <Link
            textStyle="headerLink"
            href={
              "https://www.worldcubeassociation.org/competitions/" +
              competitionInfo.id +
              ".pdf"
            }
          >
            {t("competitions.competition_info.pdf.download")}
            <WcaDocsIcon />
          </Link>
        </Button>
      </Card.Body>
    </Card.Root>
  );
}
