import { GridItem, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { getPersonInfo } from "@/lib/wca/persons/getPersonInfo";
import { Metadata } from "next";
import { getT } from "@/lib/i18n/get18n";
import ProfileCard from "@/components/persons/ProfileCard";
import { StaffGroup, StaffStatus } from "@/components/RoleBadge";
import _ from "lodash";
import ResultsAndMedalsOverview from "@/components/persons/ResultsAndMedalsOverview";
import PersonalRecordsTable from "@/components/persons/PersonalRecordsTable";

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
  const { t } = await getT();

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
  };

  const teamRoles: ProfileRole[] = personDetails.teams.map((team) => {
    if (team.status === null) {
      return {
        label: t("user_groups.group_types.board"),
        staffGroup: "board",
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
        },
      ]
    : [];

  const roles = [...teamRoles, ...delegateRoles];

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
        <GridItem colSpan={{ base: 1, xl: 17 }}>
          <PersonalRecordsTable
            records={personDetails.ranks_by_event}
            countryIso2={personDetails.country_iso2}
            wcaId={wcaId}
          />
          <ResultsAndMedalsOverview
            personDetails={personDetails}
            wcaId={wcaId}
            championshipPodiumCount={championshipPodiumCount}
            medalCount={medalCount}
            recordCount={recordCount}
          />
        </GridItem>
      </SimpleGrid>
    </VStack>
  );
}
