import _ from "lodash";
import { Heading, SimpleGrid, Stack, Text, VStack } from "@chakra-ui/react";
import UserBadge from "@/components/UserBadge";
import { officerRoleBadgeStyle } from "@/lib/wca/roles/roleBadgeStyles";
import OpenapiError from "@/components/ui/openapiError";
import { getT } from "@/lib/i18n/get18n";
import { getBoardRoles, getOfficersRoles } from "@/lib/wca/roles/activeRoles";
import { Metadata } from "next";
import EmailCopyButton from "@/components/EmailCopyButton";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("page.officers_and_board.title"),
  };
}

export default async function OfficersAndBoard() {
  const { t } = await getT();

  const {
    data: officerRoles,
    error: officerRolesError,
    response: officerRolesResponse,
  } = await getOfficersRoles();

  const {
    data: boardRoles,
    error: boardRolesError,
    response: boardRolesResponse,
  } = await getBoardRoles();

  if (officerRolesError)
    return <OpenapiError response={officerRolesResponse} t={t} />;
  if (boardRolesError)
    return <OpenapiError response={boardRolesResponse} t={t} />;

  // The same user can hold multiple officer positions, and it won't be good to show same user
  // multiple times.
  const groupedOfficerRoles = _.groupBy(
    officerRoles,
    (officer) => officer.user.id,
  );

  const officers = _.uniqBy(officerRoles, "user.wca_id");

  return (
    <VStack align="left">
      <Heading size="5xl">{t("page.officers_and_board.title")}</Heading>
      <Heading size="2xl">{t("user_groups.group_types.officers")}</Heading>
      <Text>{t("page.officers_and_board.officers_description")}</Text>
      <SimpleGrid columns={{ base: 1, md: 3 }} gap="16px">
        {officers.map((officer) => (
          <UserBadge
            t={t}
            key={officer.id}
            profilePicture={officer.user.avatar}
            name={officer.user.name}
            roles={groupedOfficerRoles[officer.user.id].map((role) => ({
              teamRole: t(
                `enums.user_roles.status.officers.${role.metadata.status}`,
              ),
              ...officerRoleBadgeStyle,
            }))}
            wcaId={officer.user.wca_id}
          />
        ))}
      </SimpleGrid>
      <Stack direction="row" gap={3} justify="start" align="center">
        <Heading size="2xl">{t("user_groups.group_types.board")} </Heading>
        <EmailCopyButton email={boardRoles[0].group.metadata!.email || ""} />
      </Stack>
      <Text>{t("page.officers_and_board.board_description")}</Text>
      <SimpleGrid columns={{ base: 1, md: 3 }} gap="16px">
        {boardRoles.map((board) => (
          <UserBadge
            t={t}
            key={board.id}
            profilePicture={board.user.avatar}
            name={board.user.name}
            wcaId={board.user.wca_id}
          />
        ))}
      </SimpleGrid>
    </VStack>
  );
}
