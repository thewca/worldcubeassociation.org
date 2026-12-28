import { Card, Tabs, Text, VStack } from "@chakra-ui/react";
import { getPersonInfo } from "@/lib/wca/persons/getPersonInfo";
import ProfileCard from "@/components/persons/ProfileCard";
import { GridItem, SimpleGrid } from "@chakra-ui/react";
import PersonalRecordsTable from "@/components/persons/PersonalRecordsTable";
import MedalSummaryCard from "@/components/persons/MedalSummaryCard";
import RecordSummaryCard from "@/components/persons/RecordSummaryCard";
import ResultsTab from "@/components/persons/ResultsTab";
import CompetitionsTab from "@/components/persons/CompetitionsTab";
import RecordsTab from "@/components/persons/RecordsTab";
import MapTab from "@/components/persons/MapTab";
import ChampionshipPodiumsTab from "@/components/persons/ChampionshipPodiums";
import { StaffGroup, StaffStatus } from "@/components/RoleBadge";
import _ from "lodash";
import { Metadata } from "next";
import { getT } from "@/lib/i18n/get18n";
import { route, type RouteLiteral } from "nextjs-routes";

type TitleProps = {
  params: Promise<{ wcaId: string }>;
};

export async function generateMetadata({
  params,
}: TitleProps): Promise<Metadata> {
  const { wcaId } = await params;

  const { data: personDetails, error } = await getPersonInfo(wcaId);

  if (error || !personDetails) return { title: "Person Not Found" };

  return {
    title: `${personDetails.name}`,
  };
}

export default async function PersonOverview({
  params,
}: {
  params: Promise<{ wcaId: string }>;
}) {
  const { wcaId } = await params;
  const { data: personDetails, error } = await getPersonInfo(wcaId);
  const { t, lng } = await getT();

  if (error) {
    return <Text>{t("errors.next_frontend.load_error.person")}</Text>;
  }

  if (!personDetails) {
    return <Text>{t("persons.show.not_found")}</Text>;
  }

  type ProfileRole = {
    label: string;
    staffGroup: StaffGroup;
    staffStatus?: StaffStatus;
    href?: RouteLiteral;
  };

  const teamRoles: ProfileRole[] = personDetails.teams.map((team) => {
    if (team.status === null) {
      return {
        label: t("user_groups.group_types.board"),
        staffGroup: "board",
        href: route({ pathname: "/executives" }),
      };
    }

    // i18n-tasks-use t("persons.show.team_role_badge.leader")
    // i18n-tasks-use t("persons.show.team_role_badge.senior_member")
    // i18n-tasks-use t("persons.show.team_role_badge.member")
    return {
      label: t(`persons.show.team_role_badge.${team.status}`, {
        team: team.friendly_id.toUpperCase(),
      }),
      staffGroup: "team",
      staffStatus: team.status,
      href: route({
        pathname: "/teams-committees",
        query: { team: team.friendly_id },
      }),
    };
  });

  const delegateRoles: ProfileRole[] = personDetails.delegate_status
    ? [
        {
          label: t(
            `enums.user_roles.status.delegate_regions.${personDetails.delegate_status}`,
          ),
          staffGroup: "delegate",
          staffStatus: personDetails.delegate_status as StaffStatus,
          href: route({ pathname: "/delegates" }),
        },
      ]
    : [];

  // i18n-tasks-use t("enums.user_roles.status.officers.executive_director")
  // i18n-tasks-use t("enums.user_roles.status.officers.chief_operating_officer")
  // i18n-tasks-use t("enums.user_roles.status.officers.chair")
  // i18n-tasks-use t("enums.user_roles.status.officers.vice_chair")
  // i18n-tasks-use t("enums.user_roles.status.officers.secretary")
  // i18n-tasks-use t("enums.user_roles.status.officers.treasurer")
  const officerRoles: ProfileRole[] = personDetails.officer_roles.map(
    (officerStatus) => ({
      label: t(`enums.user_roles.status.officers.${officerStatus}`),
      staffGroup: "officer",
      href: route({ pathname: "/executives" }),
    }),
  );

  const languageNames = new Intl.DisplayNames([lng], { type: "language" });
  const translatorRoles: ProfileRole[] = personDetails.translator_locales.map(
    (translatorLocale) => ({
      label: t("persons.show.translator_badge", {
        language: languageNames.of(translatorLocale) ?? translatorLocale,
      }),
      staffGroup: "translator",
    }),
  );

  const roles = [
    ...officerRoles,
    ...teamRoles,
    ...delegateRoles,
    ...translatorRoles,
  ];

  const medalCount =
    personDetails.medals.gold +
    personDetails.medals.silver +
    personDetails.medals.bronze;

  const recordCount =
    personDetails.records.national +
    personDetails.records.continental +
    personDetails.records.world;

  const championshipPodiumCount = _.sumBy(
    Object.values(personDetails.championship_podium_results),
    "length",
  );

  const hasRecords = recordCount > 0;
  const hasMedals = medalCount > 0;
  const hasChampionshipPodiums = championshipPodiumCount !== 0;

  return (
    <VStack align="center">
      {/* Profile Section */}
      <SimpleGrid
        gap={8}
        columns={{ base: 1, xl: 24 }}
        paddingY={8}
        width="full"
      >
        <GridItem colSpan={{ base: 1, xl: 7 }}>
          <ProfileCard
            name={personDetails.name}
            previousPersons={personDetails.previous_persons}
            profilePicture={personDetails.avatar}
            roles={roles}
            wcaId={wcaId}
            userId={personDetails.user_id}
            gender={personDetails.gender}
            regionIso2={personDetails.country_iso2}
            competitions={personDetails.competition_count}
            completedSolves={personDetails.completed_solves_count}
            medalCount={medalCount}
            recordCount={recordCount}
            championshipPodiumCount={championshipPodiumCount}
          />
        </GridItem>
        {/* Records and Medals */}
        <GridItem colSpan={{ base: 1, xl: 17 }}>
          <PersonalRecordsTable
            records={personDetails.ranks_by_event}
            countryIso2={personDetails.country_iso2}
            wcaId={wcaId}
          />
          <SimpleGrid gap={8} columns={{ base: 1, md: 6 }} padding={0} pt={8}>
            {hasMedals && (
              <GridItem colSpan={{ base: 1, md: hasRecords ? 3 : 6 }}>
                <MedalSummaryCard
                  gold={personDetails.medals.gold}
                  silver={personDetails.medals.silver}
                  bronze={personDetails.medals.bronze}
                />
              </GridItem>
            )}
            {hasRecords && (
              <GridItem colSpan={{ base: 1, md: hasMedals ? 3 : 6 }}>
                <RecordSummaryCard
                  world={personDetails.records.world}
                  continental={personDetails.records.continental}
                  national={personDetails.records.national}
                />
              </GridItem>
            )}

            {/* Tabs */}
            <GridItem colSpan={{ base: 1, md: 6 }}>
              <Card.Root>
                <Tabs.Root
                  defaultValue="results"
                  fitContent
                  variant="plain"
                  lazyMount
                  colorPalette="blue"
                  highContrast
                >
                  <Card.Header padding={0}>
                    <Tabs.List>
                      <Tabs.Trigger value="results">
                        {t("persons.show.results")}
                      </Tabs.Trigger>
                      <Tabs.Trigger value="competitions">
                        {t("competitions.index.title")}
                      </Tabs.Trigger>
                      {hasRecords && (
                        <Tabs.Trigger value="records">
                          {t("persons.show.records")}
                        </Tabs.Trigger>
                      )}
                      {hasChampionshipPodiums && (
                        <Tabs.Trigger value="championship-podiums">
                          {t("persons.show.championship_podiums")}
                        </Tabs.Trigger>
                      )}
                      <Tabs.Trigger value="map">
                        {t("persons.show.competitions_map")}
                      </Tabs.Trigger>
                      <Tabs.Indicator
                        bg="colorPalette.solid"
                        borderBottomRadius={0}
                      />
                    </Tabs.List>
                  </Card.Header>
                  <Card.Body>
                    <Tabs.Content value="results">
                      <ResultsTab
                        wcaId={wcaId}
                        eventsWithResults={personDetails.event_ids_with_results}
                      />
                    </Tabs.Content>
                    <Tabs.Content value="competitions">
                      <CompetitionsTab wcaId={wcaId} />
                    </Tabs.Content>
                    {hasRecords && (
                      <Tabs.Content value="records">
                        <RecordsTab wcaId={wcaId} />
                      </Tabs.Content>
                    )}
                    {hasChampionshipPodiums && (
                      <Tabs.Content value="championship-podiums">
                        <ChampionshipPodiumsTab
                          championshipPodiums={
                            personDetails.championship_podium_results
                          }
                        />
                      </Tabs.Content>
                    )}
                    <Tabs.Content value="map">
                      <MapTab wcaId={wcaId} />
                    </Tabs.Content>
                  </Card.Body>
                </Tabs.Root>
              </Card.Root>
            </GridItem>
          </SimpleGrid>
        </GridItem>
      </SimpleGrid>
    </VStack>
  );
}
