"use client";

import { components } from "@/types/openapi";
import {
  Avatar,
  AvatarGroup,
  Badge,
  Card,
  Circle,
  CloseButton,
  Dialog,
  Float,
  HStack,
  Icon,
  Portal,
  Stack,
  Stat,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { Link as ChakraLink } from "@chakra-ui/react";
import {
  ChakraMarkdown,
  wrapSpacedLinkDestinations,
} from "@/components/Markdown";
import { LuChevronRight, LuFlag } from "react-icons/lu";
import { useT } from "@/lib/i18n/useI18n";
import { toAvatarName } from "@/lib/utils";
import RailsLink from "@/components/RailsLink";
import { Tooltip } from "@/components/ui/tooltip";
import _ from "lodash";

type OrganizerPerson = components["schemas"]["V1OrganizationTeamMember"];

const DELEGATE_ROLES: OrganizerPerson["roles"] = [
  "delegate",
  "junior_delegate",
  "trainee_delegate",
];

type OrganizerMode = "organizers" | "delegates";

const LEAD_ROLE_BY_MODE: Record<
  OrganizerMode,
  OrganizerPerson["roles"][number]
> = {
  organizers: "lead_organizer",
  delegates: "lead_delegate",
};

function sortLeadFirst(members: OrganizerPerson[], mode: OrganizerMode) {
  const leadIndex = _.findIndex(members, (member) =>
    member.roles.includes(LEAD_ROLE_BY_MODE[mode]),
  );

  if (leadIndex <= 0) return members;

  return [
    members[leadIndex],
    ..._.filter(members, (__, index) => index !== leadIndex),
  ];
}

function ClickableOrganizer({
  organizer,
  mode,
  leadIndicator = "badge",
}: {
  organizer: OrganizerPerson;
  mode: "organizers" | "delegates";
  // As float avatar indicator to avoid bad overflow
  leadIndicator?: "badge" | "avatar";
}) {
  const { t } = useT();
  const isLead = organizer.roles.includes(LEAD_ROLE_BY_MODE[mode]);

  // i18n-tasks-use t('competitions.competition_form.labels.staff.lead_organizer_id')
  // i18n-tasks-use t('competitions.competition_form.labels.staff.lead_delegate_id')
  const leadText = t(
    `competitions.competition_form.labels.staff.${mode === "organizers" ? "lead_organizer_id" : "lead_delegate_id"}`,
  );

  return (
    <HStack key={organizer.id} minW={0}>
      <Avatar.Root flexShrink={0} size={{ base: "md", lg: "sm", xl: "md" }}>
        <Avatar.Fallback name={toAvatarName(organizer.name)} />
        <Avatar.Image src={organizer.avatar.thumb_url} />
        {isLead && leadIndicator === "avatar" && (
          <Float placement="bottom-end" offsetX="1" offsetY="1">
            <Tooltip content={leadText} showArrow>
              <Circle
                size="4"
                bg="blue.solid"
                color="blue.contrast"
                outline="2px solid"
                outlineColor="bg"
                role="img"
                aria-label={leadText}
              >
                <Icon boxSize="2.5">
                  <LuFlag />
                </Icon>
              </Circle>
            </Tooltip>
          </Float>
        )}
      </Avatar.Root>
      <Stack gap={0.5} justify="start" minW={0}>
        <ChakraLink
          href={organizer.url ?? undefined}
          display="flex"
          alignItems="center"
          minW={0}
          title={organizer.name}
          gap={{ base: 2, lg: 1, xl: 2 }}
        >
          <Text as="span" truncate minW={0}>
            {organizer.name}
          </Text>
        </ChakraLink>
        {isLead && leadIndicator === "badge" && (
          <Badge
            variant="subtle"
            colorPalette="blue"
            w="fit-content"
            rounded="full"
            px="2"
            size="xs"
          >
            <Icon>
              <LuFlag />
            </Icon>
            {leadText}
          </Badge>
        )}
      </Stack>
    </HStack>
  );
}

function OrganizersSection({
  organizers,
  mode,
}: {
  organizers: OrganizerPerson[];
  mode: "organizers" | "delegates";
}) {
  const { t } = useT();
  const sortedOrganizers = sortLeadFirst(organizers, mode);
  const [first, ...rest] = sortedOrganizers;

  const avatarLimit =
    useBreakpointValue(
      {
        base: 2,
        sm: 6,
        lg: 2,
        xl: 6,
      },
      { fallback: "md" },
    ) || 4;

  // Doing it directly on the element made the linter split it into multiple lines
  // but this caused the Ruby test for unused i18n keys to fail
  const ariaLabel = t("competitions.competition_info.view_more_members", {
    count: rest.length,
  });

  return (
    <Stack direction="row" gap={{ base: 3, lg: 1, xl: 3 }} minW={0} maxW="full">
      {first && (
        <ClickableOrganizer
          organizer={first}
          mode={mode}
          leadIndicator="avatar"
        />
      )}
      {!!rest.length && (
        <Dialog.Root placement="center" lazyMount>
          <Dialog.Trigger asChild>
            <Card.Root
              asChild
              flexShrink={0}
              variant="outline"
              rounded="full"
              cursor="pointer"
              transition="backgrounds"
              _hover={{ bg: "bg.muted" }}
              _active={{ bg: "bg.emphasized" }}
              focusVisibleRing="outside"
            >
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={ariaLabel}
              >
                <Card.Body
                  py="1"
                  px="1.5"
                  flexDirection="row"
                  alignItems="center"
                  gap={{ base: 2, lg: 0, xl: 2 }}
                >
                  <AvatarGroup>
                    {rest
                      .filter((_, i) => i < avatarLimit)
                      .map((delegate) => (
                        <Avatar.Root key={delegate.id} size="xs">
                          <Avatar.Fallback name={toAvatarName(delegate.name)} />
                          <Avatar.Image src={delegate.avatar.thumb_url} />
                        </Avatar.Root>
                      ))}
                  </AvatarGroup>
                  <Text fontSize="xs">
                    {t("competitions.competition_info.see_more", {
                      count: rest.length,
                    })}
                  </Text>
                  <Icon>
                    <LuChevronRight />
                  </Icon>
                </Card.Body>
              </button>
            </Card.Root>
          </Dialog.Trigger>
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <OrganizersModal
                organizers={sortedOrganizers}
                title={t(
                  `competitions.competition_info.${mode === "organizers" ? "organizer_plural" : "delegate"}.other`,
                )}
                mode={mode}
              />
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      )}
    </Stack>
  );
}

export default function OrganizationTeamCard({
  competitionInfo,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
}) {
  const { t } = useT();

  const organizers = competitionInfo.organization_team.filter((member) =>
    member.roles.includes("organizer"),
  );
  const delegates = competitionInfo.organization_team.filter((member) =>
    member.roles.some((role) => DELEGATE_ROLES.includes(role)),
  );

  const isPlural = (arr: OrganizerPerson[]) => arr.length > 1;

  return (
    // No width floor: from `md` the page puts this card in one of two columns *beside*
    //   the tab sidebar, which leaves each column narrower than the floor used to be.
    <Card.Root>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("competitions.competition_info.organization_team")}
        </Card.Title>
        <Stat.Root variant="competition" minW={0}>
          <Stat.Label fontWeight="medium">
            {t(
              `competitions.competition_info.organizer_plural.${isPlural(organizers) ? "other" : "one"}`,
            )}
          </Stat.Label>
          <Stat.ValueText minW={0} maxW="full">
            <OrganizersSection organizers={organizers} mode="organizers" />
          </Stat.ValueText>
        </Stat.Root>

        <Stat.Root variant="competition" minW={0}>
          <Stat.Label fontWeight="medium">
            {t(
              `competitions.competition_info.delegate.${isPlural(delegates) ? "other" : "one"}`,
            )}
          </Stat.Label>
          <Stat.ValueText minW={0} maxW="full">
            <OrganizersSection organizers={delegates} mode="delegates" />
          </Stat.ValueText>
        </Stat.Root>

        <Stat.Root variant="competition">
          <Stat.Label>{t("competitions.competition_info.contact")}</Stat.Label>
          {competitionInfo.contact ? (
            <ChakraMarkdown paragraphAs={Stat.ValueText} flexWrap="wrap">
              {wrapSpacedLinkDestinations(competitionInfo.contact)}
            </ChakraMarkdown>
          ) : (
            <Stat.ValueText>
              <RailsLink
                href={`/contact?${new URLSearchParams({
                  contactRecipient: "competition",
                  competitionId: competitionInfo.id,
                })}`}
              >
                {t("competitions.competition_info.organization_team")}
              </RailsLink>
            </Stat.ValueText>
          )}
        </Stat.Root>
      </Card.Body>
    </Card.Root>
  );
}

function OrganizersModal({
  organizers,
  title,
  mode,
}: {
  organizers: OrganizerPerson[];
  title: string;
  mode: "organizers" | "delegates";
}) {
  return (
    <Dialog.Content>
      <Dialog.Header>
        <Dialog.Title>{title}</Dialog.Title>
      </Dialog.Header>
      <Dialog.CloseTrigger asChild>
        <CloseButton size="sm" />
      </Dialog.CloseTrigger>
      <Dialog.Body>
        <Stack>
          {organizers.map((organizer) => (
            <ClickableOrganizer
              key={organizer.id}
              organizer={organizer}
              mode={mode}
            />
          ))}
        </Stack>
      </Dialog.Body>
    </Dialog.Content>
  );
}
