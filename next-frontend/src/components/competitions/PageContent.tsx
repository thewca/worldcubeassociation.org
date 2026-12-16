"use client";

import { usePathname } from "next/navigation";
import _ from "lodash";
import { activityCodeFromPath } from "./TabMenu";
import { useT } from "@/lib/i18n/useI18n";
import { Box, Breadcrumb, Heading, Icon, Stack, Text } from "@chakra-ui/react";
import { components } from "@/types/openapi";
import { LuHouse } from "react-icons/lu";
import { route } from "nextjs-routes";
import { CompetitionNavTab } from "@/lib/wca/competitions/tabs";
import { createContext, useContext } from "react";

const CompetitionContext = createContext<
  components["schemas"]["V1CompetitionInfo"] | undefined
>(undefined);

const BY_PERSON_PAGE_ID = "by-person";
const COMPETITOR_RESULT_PAGE_ID = "competitor_results";

// Matches ".../live/competitors/<registrationId>"
const COMPETITOR_RESULT_PATH = /\/live\/competitors\/[^/]+\/?$/;

export function pageIdFromPath(pathname: string, fullPath: string): string {
  if (COMPETITOR_RESULT_PATH.test(fullPath)) {
    return COMPETITOR_RESULT_PAGE_ID;
  }

  // Handled separately because activityCodeFromPath would cut "by-person" down to "by"
  if (pathname === BY_PERSON_PAGE_ID) {
    return BY_PERSON_PAGE_ID;
  }

  return activityCodeFromPath(pathname) ?? decodeURIComponent(pathname);
}

export function getTabTranslation(pageId: string, tabs: CompetitionNavTab[]) {
  // i18n-tasks-use t('competitions.nav.menu.competitor_results')
  if (pageId === COMPETITOR_RESULT_PAGE_ID) {
    return "competitions.nav.menu.competitor_results";
  }

  return _.get(_.find(tabs, { menuKey: pageId }), "i18nKey");
}

function BreadcrumbHeader({
  page,
  children,
}: {
  page: string;
  children?: React.ReactNode;
}) {
  const competition = useContext(CompetitionContext)!;

  return (
    <Breadcrumb.Root hideFrom="md">
      <Breadcrumb.List flexWrap="nowrap">
        <Breadcrumb.Item flexShrink={0}>
          <Breadcrumb.Link
            href={route({
              pathname: "/competitions/[competitionId]",
              query: { competitionId: competition.id },
            })}
          >
            <Stack direction="row" alignItems="center" gap={1}>
              <Icon mb={0.5}>
                <LuHouse size={14} />
              </Icon>
              {competition.name}
            </Stack>
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator flexShrink={0} />
        <Breadcrumb.Item minW={0} textTransform="capitalize">
          <Text as="span" truncate title={page}>
            {page}
          </Text>
          {children}
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}

export default function Content({
  competition,
  children,
  tabs,
  hideHeader = false,
}: {
  competition: components["schemas"]["V1CompetitionInfo"];
  children: React.ReactNode;
  tabs: CompetitionNavTab[];
  hideHeader?: boolean;
}) {
  const { t } = useT();
  const pathName = usePathname();
  const path = _.last(pathName.split("/")) || "";
  const currentPath =
    path.toLowerCase() === competition.id.toLowerCase() ? "general" : path;

  const pageId = pageIdFromPath(currentPath, pathName);

  const headerKey = getTabTranslation(pageId, tabs);

  const tHeader = headerKey ? t(headerKey) : pageId;
  return (
    <CompetitionContext.Provider value={competition}>
      {pageId !== "general" && !hideHeader && <PageHeader title={tHeader} />}
      {children}
    </CompetitionContext.Provider>
  );
}

export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  const competition = useContext(CompetitionContext)!;

  return (
    <Stack gap={0} mb={2}>
      <BreadcrumbHeader page={title}>{children}</BreadcrumbHeader>
      <Box hideBelow="md">
        <Text color="fg.muted" fontSize="xs">
          {competition.name}
        </Text>
        <Stack
          direction="row"
          justifyContent="start"
          alignItems="center"
          mb={2}
          gap={3}
        >
          <Heading size="3xl" fontWeight="bold" textTransform="capitalize">
            {title}
          </Heading>
          {children}
        </Stack>
      </Box>
    </Stack>
  );
}
