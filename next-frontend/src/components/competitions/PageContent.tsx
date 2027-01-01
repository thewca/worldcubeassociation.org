"use client";

import { usePathname } from "next/navigation";
import _ from "lodash";
import { activityCodeFromPath } from "./TabMenu";
import { useT } from "@/lib/i18n/useI18n";
import { Breadcrumb, Heading, Icon, Stack, Text } from "@chakra-ui/react";
import { components } from "@/types/openapi";
import { LuHouse } from "react-icons/lu";
import { route } from "nextjs-routes";
import { CompetitionNavTab } from "@/lib/wca/competitions/tabs";
import { createContext, useContext } from "react";

const CompetitionContext = createContext<
  components["schemas"]["V1CompetitionInfo"] | undefined
>(undefined);

function useCompetitionInfo() {
  const context = useContext(CompetitionContext);
  if (!context) {
    throw new Error("useCompetitionInfo must be used within a Content");
  }
  return context;
}

const BY_PERSON_PAGE_ID = "by-person";
const COMPETITOR_RESULT_PAGE_ID = "competitor_results";
const MANAGE_ROUNDS_PAGE_ID = "manage_rounds";

// Matches ".../live/competitors/<registrationId>"
const COMPETITOR_RESULT_PATH = /\/live\/competitors\/[^/]+\/?$/;
const MANAGE_ROUNDS_PATH = /\/live\/admin\/?$/;

export function pageIdFromPath(pathname: string, fullPath: string): string {
  if (COMPETITOR_RESULT_PATH.test(fullPath)) {
    return COMPETITOR_RESULT_PAGE_ID;
  }

  if (MANAGE_ROUNDS_PATH.test(fullPath)) {
    return MANAGE_ROUNDS_PAGE_ID;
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

  // i18n-tasks-use t('competitions.live.manage_rounds')
  if (pageId === MANAGE_ROUNDS_PAGE_ID) {
    return "competitions.live.manage_rounds";
  }

  return _.get(_.find(tabs, { menuKey: pageId }), "i18nKey");
}

function BreadcrumbHeader({ page }: { page: string }) {
  const competition = useCompetitionInfo();

  return (
    <Breadcrumb.Root hideFrom="md" minW={0}>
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
  const competition = useCompetitionInfo();

  return (
    <Stack gap={0} mb={2}>
      <Text color="fg.muted" fontSize="xs" hideBelow="md">
        {competition.name}
      </Text>
      <Stack direction="row" justifyContent="start" alignItems="center" gap={3}>
        <BreadcrumbHeader page={title} />
        <Heading
          size="3xl"
          fontWeight="bold"
          textTransform="capitalize"
          hideBelow="md"
        >
          {title}
        </Heading>
        {children}
      </Stack>
    </Stack>
  );
}
