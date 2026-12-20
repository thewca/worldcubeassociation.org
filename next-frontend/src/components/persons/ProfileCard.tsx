import React from "react";
import {
  Card,
  Center,
  Flex,
  Text,
  Dialog,
  CloseButton,
  Portal,
  List,
  IconButton,
  Icon,
  DataList,
  SimpleGrid,
  HStack,
  VStack,
  Stat,
  Link,
} from "@chakra-ui/react";
import NextLink from "next/link";
import type { RouteLiteral } from "nextjs-routes";
import { Image } from "@chakra-ui/react";
import RoleBadge, { StaffGroup, StaffStatus } from "@/components/RoleBadge";
import MyResultsIcon from "@/components/icons/MyResultsIcon";
import RegulationsHistoryIcon from "@/components/icons/RegulationsHistoryIcon";
import NationalChampionshipIcon from "@/components/icons/NationalChampionshipIcon";
import { LuStar, LuCircleHelp, LuPencil } from "react-icons/lu";
import WcaFlag from "@/components/WcaFlag";
import CountryMap, { countryName } from "@/components/CountryMap";
import { getT } from "@/lib/i18n/get18n";
import RailsLink from "@/components/RailsLink";
import getPermissions from "@/lib/wca/permissions.server";
import type { components } from "@/types/openapi";

interface ProfileData {
  name: string;
  previousPersons: components["schemas"]["V1PersonInfo"]["previous_persons"];
  profilePicture: components["schemas"]["UserAvatar"];
  roles: {
    label: string;
    staffGroup: StaffGroup;
    staffStatus?: StaffStatus;
    href?: RouteLiteral;
  }[];
  wcaId: string;
  userId: number | null;
  gender: components["schemas"]["V1PersonInfo"]["gender"];
  regionIso2: string;
  competitions: number;
  completedSolves: number;
  medalCount: number;
  recordCount: number;
  championshipPodiumCount: number;
}

const ProfileCard: React.FC<ProfileData> = async ({
  name,
  previousPersons,
  profilePicture,
  roles,
  wcaId,
  userId,
  gender,
  regionIso2,
  competitions,
  completedSolves,
  medalCount,
  recordCount,
  championshipPodiumCount,
}) => {
  const startYear = Number.parseInt(wcaId.slice(0, 4));
  const currentYear = new Date().getFullYear();
  const careerYears = currentYear - startYear;

  // Mirrors `Person#gender_visible?` in Rails: "other" and unrecorded genders are not displayed.
  const isGenderVisible = gender === "m" || gender === "f";

  const achievementVisibility = {
    champsPodium: championshipPodiumCount > 0,
    records: recordCount > 0,
    career: startYear !== currentYear,
    medals: medalCount > 0,
  };

  const hasAnyAchievement = Object.values(achievementVisibility).includes(true);

  const { t } = await getT();
  const permissions = await getPermissions();

  // There is still plenty of users who don't have an account so they don't have a userId
  const canEditUser =
    userId !== null && Boolean(permissions?.canEditUser(userId.toString()));

  // Rails also serves the placeholder when an uploaded avatar has no attachment.
  const usesDefaultAvatar =
    profilePicture.is_default ||
    /\/missing_avatar_thumb(?:-[a-f0-9]+)?\.png$/.test(
      new URL(profilePicture.url).pathname,
    );

  const roleBadges = roles.map((role, index) => {
    const badge = (
      <RoleBadge
        teamRole={role.label}
        staffGroup={role.staffGroup}
        staffStatus={role.staffStatus}
      />
    );

    if (!role.href) {
      return <React.Fragment key={index}>{badge}</React.Fragment>;
    }

    return (
      <Link key={index} asChild unstyled>
        <NextLink href={role.href} prefetch={false}>
          {badge}
        </NextLink>
      </Link>
    );
  });

  return (
    <Card.Root
      size="sm"
      display={{ base: "flex", mdToXl: "grid" }}
      gridTemplateColumns="auto minmax(0, 1fr)"
      position={{ base: "static", xl: "sticky" }}
      top={4}
    >
      <Card.Header
        maxW={{ base: "none", mdToXl: "xs" }}
        hideBelow={usesDefaultAvatar ? "xl" : undefined}
      >
        <Center>
          <Image
            src={profilePicture.url}
            rounded="md"
            alt={t("common.user.profile_picture")}
            minW={0}
            maxW="full"
            maxH={{ base: "3xs", md: "xs" }}
          />
        </Center>
      </Card.Header>

      <Card.Body gridColumn="2">
        <Card.Title>
          <HStack>
            <WcaFlag code={regionIso2} size="2xl" />
            <Text
              textStyle="h2"
              textBoxTrim={{ base: "none", mdToXl: "trim-both" }}
              textBoxEdge="cap alphabetic"
            >
              {name}
            </Text>
            {canEditUser && (
              <IconButton
                asChild
                variant="ghost"
                size="sm"
                aria-label={t("layouts.navigation.edit_profile")}
              >
                <RailsLink href={`/users/${userId}/edit`}>
                  <LuPencil />
                </RailsLink>
              </IconButton>
            )}
          </HStack>
          {previousPersons.length > 0 && (
            <Text color="fg.muted">
              ({t("persons.show.previously")}{" "}
              {previousPersons
                .map(
                  (previousPerson) =>
                    `${previousPerson.name} - ${countryName(previousPerson.country_iso2, t)}`,
                )
                .join(", ")}
              )
            </Text>
          )}
          <Flex direction="row" wrap="wrap" align="start" gap="4px 8px">
            {roleBadges}
          </Flex>
        </Card.Title>
        <SimpleGrid columns={2} columnGap={2}>
          <DataList.Root variant="bold" gap={{ base: 2, xl: 4 }}>
            <DataList.Item>
              <DataList.ItemLabel>{t("common.user.wca_id")}</DataList.ItemLabel>
              <DataList.ItemValue>{wcaId}</DataList.ItemValue>
            </DataList.Item>
            {isGenderVisible && (
              <DataList.Item>
                <DataList.ItemLabel>
                  {t("activerecord.attributes.user.gender")}
                </DataList.ItemLabel>
                <DataList.ItemValue>
                  {t(`enums.user.gender.${gender}`)}
                </DataList.ItemValue>
              </DataList.Item>
            )}
            <DataList.Item>
              <DataList.ItemLabel>
                {t("persons.show.completed_solves")}
              </DataList.ItemLabel>
              <DataList.ItemValue>{completedSolves}</DataList.ItemValue>
            </DataList.Item>
          </DataList.Root>
          <DataList.Root variant="bold" gap={{ base: 2, xl: 4 }}>
            <DataList.Item>
              <DataList.ItemLabel>{t("common.country")}</DataList.ItemLabel>
              <DataList.ItemValue>
                <CountryMap code={regionIso2} t={t} />
              </DataList.ItemValue>
            </DataList.Item>
            <DataList.Item>
              <DataList.ItemLabel>
                {t("layouts.navigation.competitions")}
              </DataList.ItemLabel>
              <DataList.ItemValue>{competitions}</DataList.ItemValue>
            </DataList.Item>
          </DataList.Root>
        </SimpleGrid>
        {hasAnyAchievement && (
          <VStack align="start">
            <HStack gap={1}>
              <Text textStyle="s4">{t("persons.show.achievements.title")}</Text>
              <Dialog.Root placement="center" motionPreset="slide-in-bottom">
                <Dialog.Trigger asChild>
                  <IconButton variant="ghost">
                    <LuCircleHelp />
                  </IconButton>
                </Dialog.Trigger>
                <Portal>
                  <Dialog.Backdrop />
                  <Dialog.Positioner>
                    <Dialog.Content>
                      <Dialog.Header>
                        <Dialog.Title>
                          {t("persons.show.achievements.explanation_title")}
                        </Dialog.Title>
                      </Dialog.Header>
                      <Dialog.Body>
                        <Text>
                          {t("persons.show.achievements.explanation")}
                        </Text>
                        <Text>
                          {t("persons.show.achievements.badges_intro")}
                        </Text>
                        <List.Root>
                          <List.Item>
                            {t("persons.show.championship_podiums")}
                          </List.Item>
                          <List.Item>{t("persons.show.records")}</List.Item>
                          <List.Item>
                            {t("persons.show.achievements.career_length")}
                          </List.Item>
                          <List.Item>
                            {t("persons.show.achievements.medals_won")}
                          </List.Item>
                        </List.Root>
                      </Dialog.Body>
                      <Dialog.CloseTrigger asChild>
                        <CloseButton size="sm" />
                      </Dialog.CloseTrigger>
                    </Dialog.Content>
                  </Dialog.Positioner>
                </Portal>
              </Dialog.Root>
            </HStack>
            <SimpleGrid
              columns={2}
              columnGap={2}
              rowGap={{ base: 1, xl: 2 }}
              width="full"
            >
              {achievementVisibility.champsPodium && (
                <Stat.Root variant="achievement">
                  <Stat.Label>
                    {t("persons.show.championship_podiums")}
                  </Stat.Label>
                  <Stat.ValueText>
                    <NationalChampionshipIcon />
                    {championshipPodiumCount}
                  </Stat.ValueText>
                </Stat.Root>
              )}
              {achievementVisibility.records && (
                <Stat.Root variant="achievement">
                  <Stat.Label>{t("persons.show.records")}</Stat.Label>
                  <Stat.ValueText>
                    <Icon asChild>
                      <LuStar />
                    </Icon>
                    {recordCount}
                  </Stat.ValueText>
                </Stat.Root>
              )}
              {achievementVisibility.career && (
                <Stat.Root variant="achievement">
                  <Stat.Label>
                    {t("persons.show.achievements.career")}
                  </Stat.Label>
                  <Stat.ValueText>
                    <RegulationsHistoryIcon />
                    {careerYears}
                    <Stat.ValueUnit>
                      {t("persons.show.achievements.years", {
                        count: careerYears,
                      })}
                    </Stat.ValueUnit>
                  </Stat.ValueText>
                </Stat.Root>
              )}
              {achievementVisibility.medals && (
                <Stat.Root variant="achievement">
                  <Stat.Label>
                    {t("persons.show.achievements.medals")}
                  </Stat.Label>
                  <Stat.ValueText>
                    <MyResultsIcon />
                    {medalCount}
                  </Stat.ValueText>
                </Stat.Root>
              )}
            </SimpleGrid>
          </VStack>
        )}
      </Card.Body>
    </Card.Root>
  );
};

export default ProfileCard;
