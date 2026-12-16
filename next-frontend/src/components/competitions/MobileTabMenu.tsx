"use client";

import {
  Box,
  Card,
  Button,
  Icon,
  Link as ChakraLink,
  Menu,
  Portal,
  Stack,
  type SystemStyleObject,
  Text,
} from "@chakra-ui/react";
import {
  LuBox,
  LuCalendarClock,
  LuChevronLeft,
  LuChevronUp,
  LuEllipsis,
  LuFileQuestion,
  LuLock,
  LuTrophy,
} from "react-icons/lu";
import IconDisplay from "../IconDisplay";
import {
  CompetitionNavTab,
  isTabDisabled,
  TabWithChildren,
  TabWithExternalLink,
  TabWithLink,
} from "@/lib/wca/competitions/tabs";
import { TFunction } from "i18next";
import { route } from "nextjs-routes";
import events from "@/lib/wca/data/events";
import { usePathname } from "next/navigation";
import _ from "lodash";
import { useT } from "@/lib/i18n/useI18n";
import { renderLabel } from "./TabMenu";
import { useState } from "react";

const groupTabsMap = new Map([
  ["general", "general"],
  ["register", "register"],
  ["competitors", "general"],
  ["schedule", "general"],
  ["events", "general"],
  ["podiums", "results"],
  ["all", "results"],
  ["scrambles", "results"],
  ["by-person", "results"],
  ["live", "live"],
  ["live_events", "events"],
  ["admin", "admin"],
]);

const groupIcons: Record<string, React.ReactNode> = {
  general: <LuCalendarClock />,
  register: null,
  more: <LuEllipsis />,
  admin: <LuLock />,
  results: <LuTrophy />,
  events: <LuBox />,
};

const NAV_COLOR_PALETTE = "blue";

const itemStyle: SystemStyleObject = {
  flex: "1",
  minW: "0",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "1",
  py: "2",
  px: "1",
  rounded: "2xl",
  fontSize: "xs",
  fontWeight: "medium",
  cursor: "pointer",
  _hover: { bg: "bg.muted" },
  _selected: {
    bg: "colorPalette.emphasized",
    color: "colorPalette.contrast",
    fontWeight: "bold",
  },
  _open: { bg: "colorPalette.subtle", color: "colorPalette.contrast" },
};

// Display order of tabs inside each mobile group.
// Tabs not listed here (custom tabs, per-event tabs, …) keep their original relative order at the end.
const TAB_ORDER = [
  "general",
  "schedule",
  "competitors",
  "events",
  "register",
  "podiums",
  "all",
  "scrambles",
  "by-person",
  "live",
  "admin",
];

const tabOrderIndex = (menuKey: string): number => {
  const index = TAB_ORDER.indexOf(menuKey);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
};

type GroupedTab = Record<string, CompetitionNavTab[]>;

export default function MobileTabMenu({
  tabs,
  customTabs = [],
  competitionId,
}: {
  tabs: CompetitionNavTab[];
  customTabs?: string[];
  competitionId: string;
}) {
  const { t } = useT();
  const pathName = usePathname();
  const isAdminRoute = pathName.includes("/admin");

  const path = _.last(pathName.split("/")) || "";
  const activeMenuKey = path === competitionId ? "general" : path;

  const resolveGroup = (tab: CompetitionNavTab): string | undefined =>
    groupTabsMap.get(tab.menuKey) ??
    (tab.i18nKey.includes("events") ? "events" : undefined);

  const hasCustomTabs = !_.isEmpty(customTabs);

  const customNavTabs: CompetitionNavTab[] = _.map(customTabs, (tab) => ({
    type: "tab-link",
    menuKey: tab,
    i18nKey: tab,
    href: route({
      pathname: "/competitions/[competitionId]/custom-tabs/[tabName]",
      query: { competitionId, tabName: encodeURIComponent(tab) },
    }),
  }));

  const grouped: GroupedTab = _.chain(tabs)
    .map((tab) => ({ group: resolveGroup(tab), tab }))
    .filter(
      ({ group }) =>
        !_.isUndefined(group) && !(hasCustomTabs && group === "more"),
    )
    .concat(_.map(customNavTabs, (tab) => ({ group: "more", tab })))
    .groupBy("group")
    .mapValues((entries) => _.map(entries, "tab"))
    .mapValues((groupTabs) =>
      _.sortBy(groupTabs, (tab) => tabOrderIndex(tab.menuKey)),
    )
    .mapValues((groupTabs) =>
      groupTabs.length === 1 && groupTabs[0].type === "tab-with-children"
        ? groupTabs[0].children
        : groupTabs,
    )
    .value();

  const resolveActiveGroup = (key: string): string => {
    if (groupTabsMap.has(key)) return groupTabsMap.get(key)!;
    if (
      _.some(
        customTabs,
        (tab) => tab === key || encodeURIComponent(tab) === key,
      )
    )
      return "more";
    if (_.has(events.byId, [key])) return "events";
    return "";
  };

  const activeGroup = resolveActiveGroup(activeMenuKey);

  return (
    <Box
      as="nav"
      aria-label={t("competition_tabs.headers.tabs")}
      position="fixed"
      insetInline="3"
      bottom="4"
      mb="env(safe-area-inset-bottom)"
      hideFrom="md"
      zIndex="sticky"
    >
      <Card.Root
        variant="elevated"
        rounded="3xl"
        colorPalette={NAV_COLOR_PALETTE}
      >
        <Card.Body p="1.5" flexDirection="row" gap="1">
          {_.map(grouped, (groupTabs, group) =>
            groupTabs.length === 1 && group !== "more" ? (
              <LinkItem
                key={group}
                tab={groupTabs[0]}
                selected={group === activeGroup}
                t={t}
                isAdminRoute={isAdminRoute}
              />
            ) : (
              <GroupItem
                key={group}
                group={group}
                tabs={groupTabs}
                activeMenuKey={activeMenuKey}
                t={t}
                isAdminRoute={isAdminRoute}
              />
            ),
          )}
        </Card.Body>
      </Card.Root>
    </Box>
  );
}

const getHref = (
  tab: TabWithLink | TabWithExternalLink,
  isAdminRoute: boolean,
): string => {
  if (tab.type === "tab-with-external-link") return tab.externalHref;

  return isAdminRoute && tab.hrefAdmin ? tab.hrefAdmin : tab.href;
};

interface ItemProps {
  tab: CompetitionNavTab;
  selected: boolean;
  t: TFunction;
  isAdminRoute: boolean;
}

function LinkItem({ tab, selected, t, isAdminRoute }: ItemProps) {
  if (tab.type === "tab-with-children") return null;
  const href = getHref(tab, isAdminRoute);
  const isExternal = tab.type === "tab-with-external-link";
  const isDisabled = isTabDisabled(tab);
  return (
    <ChakraLink
      unstyled
      href={isDisabled ? undefined : href}
      aria-disabled={isDisabled || undefined}
      data-disabled={isDisabled ? "" : undefined}
      tabIndex={isDisabled ? -1 : undefined}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      css={itemStyle}
      data-selected={selected ? "" : undefined}
      aria-current={selected ? "page" : undefined}
      onClick={isDisabled ? (e) => e.preventDefault() : undefined}
      _disabled={{ opacity: 0.5, cursor: "not-allowed", pointerEvents: "none" }}
    >
      <ItemLabel
        text={renderLabel(tab, t, isAdminRoute)}
        icon={tab.icon && <IconDisplay name={tab.icon} size="1.5em" />}
      />
    </ChakraLink>
  );
}

interface GroupProps {
  group: string;
  tabs: CompetitionNavTab[];
  activeMenuKey: string;
  t: TFunction;
  isAdminRoute: boolean;
}

function GroupItem({
  group,
  tabs,
  activeMenuKey,
  t,
  isAdminRoute,
}: GroupProps) {
  const groupIcon = groupIcons[group] || <LuFileQuestion />;
  const [openSubmenuKey, setOpenSubmenuKey] = useState<string>();

  return (
    <Menu.Root positioning={{ placement: "top", gutter: 12 }}>
      <Menu.Trigger asChild>
        <Button unstyled type="button" css={itemStyle} outline="none">
          <ItemLabel
            text={t(`competitions.nav.${group}`)}
            icon={<Icon boxSize="1.5em">{groupIcon}</Icon>}
            chevron
          />
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content
            colorPalette={NAV_COLOR_PALETTE}
            minW="56"
            maxW="min(20rem, calc(100vw - 2rem))"
          >
            {tabs.map((tab) => {
              const isLink = tab.type !== "tab-with-children";
              const isActive =
                tab.menuKey === activeMenuKey ||
                encodeURIComponent(tab.menuKey) === activeMenuKey ||
                (group === "events" && activeMenuKey === tab.menuKey);

              const label = isLink ? renderLabel(tab, t, isAdminRoute) : "";
              return (
                <Menu.Item
                  key={tab.menuKey}
                  value={tab.menuKey}
                  asChild={!isLink}
                  disabled={isTabDisabled(tab)}
                  bg={isActive ? "colorPalette.subtle" : undefined}
                  color={isActive ? "colorPalette.fg" : undefined}
                  fontWeight={isActive ? "bold" : undefined}
                  h="10"
                  fontSize="sm"
                  _highlighted={{
                    bg: isActive ? "colorPalette.muted" : "bg.muted",
                  }}
                >
                  {isLink ? (
                    <SingleItem
                      tab={tab}
                      label={label}
                      isActive={isActive}
                      isAdminRoute={isAdminRoute}
                    />
                  ) : (
                    <ItemWithChildren
                      tab={tab}
                      isItemActive={isActive}
                      isOpen={openSubmenuKey === tab.menuKey}
                      onToggle={() =>
                        setOpenSubmenuKey((prev) =>
                          prev === tab.menuKey ? undefined : tab.menuKey,
                        )
                      }
                      onClose={() =>
                        setOpenSubmenuKey((prev) =>
                          prev === tab.menuKey ? undefined : prev,
                        )
                      }
                      activeMenuKey={activeMenuKey}
                      t={t}
                      isAdminRoute={isAdminRoute}
                    />
                  )}
                </Menu.Item>
              );
            })}
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}

function ItemLabel({
  text,
  icon,
  chevron,
}: {
  text: string;
  icon?: React.ReactNode;
  chevron?: boolean;
}) {
  return (
    <Stack justify="center" alignItems="center" h="full" gap={1}>
      <Stack direction="row" alignItems="start" gap={0} flex={1}>
        {icon}{" "}
        {chevron && (
          <Icon size="xs">
            <LuChevronUp />
          </Icon>
        )}
      </Stack>
      <Stack flex={1} justify="center">
        <Box
          textStyle="mobileTabItem"
          textAlign="center"
          lineHeight="1.2"
          overflowWrap="anywhere"
          hyphens="auto"
          lineClamp={2}
        >
          {text}
        </Box>
      </Stack>
    </Stack>
  );
}

function SingleItem({
  tab,
  label,
  isActive,
  isAdminRoute,
}: {
  tab: TabWithLink | TabWithExternalLink;
  label: string;
  isActive: boolean;
  isAdminRoute: boolean;
}) {
  const href = getHref(tab, isAdminRoute);
  const isExternal = tab.type === "tab-with-external-link";
  const isDisabled = isTabDisabled(tab);
  return (
    <ChakraLink
      unstyled
      w="full"
      minW={0}
      href={isDisabled ? undefined : href}
      rel={isExternal ? "noopener noreferrer" : undefined}
      aria-disabled={isDisabled || undefined}
      data-disabled={isDisabled ? "" : undefined}
      tabIndex={isDisabled ? -1 : undefined}
      target={isExternal ? "_blank" : undefined}
      onClick={isDisabled ? (e) => e.preventDefault() : undefined}
      _disabled={{ opacity: 0.5, cursor: "not-allowed", pointerEvents: "none" }}
      aria-current={isActive ? "page" : undefined}
      outline="none"
    >
      <Stack direction="row" alignItems="center" gap={2} minW={0}>
        {tab.icon && (
          <Box as="span" flexShrink={0} display="inline-flex">
            <IconDisplay name={tab.icon} size="1.25em" />
          </Box>
        )}
        <Text as="span" truncate minW={0} title={label}>
          {label}
        </Text>
      </Stack>
    </ChakraLink>
  );
}

function ItemWithChildren({
  tab,
  activeMenuKey,
  isItemActive,
  isOpen,
  onToggle,
  onClose,
  t,
  isAdminRoute,
}: {
  tab: TabWithChildren;
  activeMenuKey: string;
  isItemActive: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  t: TFunction;
  isAdminRoute: boolean;
}) {
  return (
    <Menu.Root
      positioning={{ placement: "left", gutter: 2 }}
      open={isOpen}
      onOpenChange={(details) => !details.open && onClose()}
    >
      <Menu.TriggerItem
        color={isItemActive ? "colorPalette.border" : undefined}
        onClick={onToggle}
      >
        <Box as="span" flexShrink={0} display="inline-flex">
          <LuChevronLeft />
        </Box>
        {tab.icon && (
          <Box as="span" flexShrink={0} display="inline-flex">
            <IconDisplay name={tab.icon} size="1.25em" />
          </Box>
        )}
        <Text
          as="span"
          truncate
          minW={0}
          title={renderLabel(tab, t, isAdminRoute)}
        >
          {renderLabel(tab, t, isAdminRoute)}
        </Text>
      </Menu.TriggerItem>
      <Portal>
        <Menu.Positioner>
          <Menu.Content
            colorPalette={NAV_COLOR_PALETTE}
            maxW="min(20rem, calc(100vw - 2rem))"
          >
            {tab.children.map((tab) => {
              const isActive = tab.menuKey === activeMenuKey;
              return (
                <Menu.Item
                  key={tab.menuKey}
                  value={tab.menuKey}
                  disabled={isTabDisabled(tab)}
                  bg={isActive ? "colorPalette.subtle" : undefined}
                  color={isActive ? "colorPalette.fg" : undefined}
                  fontWeight={isActive ? "bold" : undefined}
                  _highlighted={{
                    bg: isActive ? "colorPalette.muted" : "bg.muted",
                  }}
                >
                  <SingleItem
                    tab={tab}
                    isActive={isActive}
                    label={renderLabel(tab, t, isAdminRoute)}
                    isAdminRoute={isAdminRoute}
                  />
                </Menu.Item>
              );
            })}
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
