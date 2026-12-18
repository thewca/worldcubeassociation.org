"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box,
  Button,
  Heading,
  Icon,
  Link as ChakraLink,
  Menu,
  Portal,
  Separator,
  Stack,
  Tabs,
  Text,
  VStack,
} from "@chakra-ui/react";
import { LuChevronDown, LuExternalLink } from "react-icons/lu";
import { route } from "nextjs-routes";
import type { TFunction } from "i18next";
import RailsLink from "@/components/RailsLink";
import TabTarget from "@/components/ui/tabTarget";
import { publicPathname } from "@/lib/i18n/publicPathname";
import { useT } from "@/lib/i18n/useI18n";
import {
  getPanelPageIds,
  getPanelPageLinkTarget,
  isExternalHref,
  isPanelPageId,
  PANEL_PAGES,
  PANELS,
  panelHasPage,
  type PanelId,
  type PanelPageId,
} from "@/lib/wca/panel/panels";

function panelSwitchHref(targetPanel: PanelId, currentPage: string) {
  if (isPanelPageId(currentPage) && panelHasPage(targetPanel, currentPage)) {
    return route({
      pathname: "/panel/[panelId]/[page]",
      query: { panelId: targetPanel, page: currentPage },
    });
  }

  return route({
    pathname: "/panel/[panelId]",
    query: { panelId: targetPanel },
  });
}

function PanelSwitcher({
  panelId,
  accessiblePanels,
  currentPage,
  t,
}: {
  panelId: PanelId;
  accessiblePanels: readonly PanelId[];
  currentPage: string;
  t: TFunction;
}) {
  const panelTitle = t(PANELS[panelId].labelKey);

  if (accessiblePanels.length <= 1) {
    return (
      <Heading as="h1" textStyle="h3" px="3">
        {panelTitle}
      </Heading>
    );
  }

  return (
    <Menu.Root positioning={{ placement: "bottom-start" }}>
      <Menu.Trigger asChild>
        <Button
          variant="outline"
          width="full"
          justifyContent="space-between"
          aria-label={t("panel.switch_panel")}
        >
          <Text truncate fontWeight="bold">
            {panelTitle}
          </Text>
          <Icon size="sm" asChild>
            <LuChevronDown />
          </Icon>
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content>
            {accessiblePanels.map((candidatePanel) => {
              const isActivePanel = candidatePanel === panelId;

              return (
                <Menu.Item
                  key={candidatePanel}
                  value={candidatePanel}
                  asChild
                  bg={isActivePanel ? "bg.subtle" : undefined}
                  fontWeight={isActivePanel ? "bold" : undefined}
                >
                  <Link
                    href={panelSwitchHref(candidatePanel, currentPage)}
                    prefetch={false}
                  >
                    {t(PANELS[candidatePanel].labelKey)}
                  </Link>
                </Menu.Item>
              );
            })}
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}

function DesktopSidebarItem({
  panelId,
  pageId,
  currentPage,
  label,
}: {
  panelId: PanelId;
  pageId: PanelPageId;
  currentPage: string;
  label: string;
}) {
  const linkTarget = getPanelPageLinkTarget(pageId);

  if (linkTarget?.kind === "rails") {
    return (
      <Tabs.Trigger
        value={pageId}
        asChild
        minHeight="fit-content"
        justifyContent="start"
      >
        <RailsLink
          href={linkTarget.href}
          unstyled
          target="_blank"
          rel="noopener noreferrer"
          color="currentColor"
          textStyle="bodyEmphasis"
          display="inline-flex"
          alignItems="center"
          gap="2"
        >
          {label}
          <Icon size="xs" asChild>
            <LuExternalLink />
          </Icon>
        </RailsLink>
      </Tabs.Trigger>
    );
  }

  if (linkTarget?.kind === "link") {
    if (isExternalHref(linkTarget.href)) {
      return (
        <Tabs.Trigger
          value={pageId}
          asChild
          minHeight="fit-content"
          justifyContent="start"
        >
          <ChakraLink
            href={linkTarget.href}
            target="_blank"
            rel="noopener noreferrer"
            color="currentColor"
            textStyle="bodyEmphasis"
            display="inline-flex"
            alignItems="center"
            gap="2"
          >
            {label}
            <Icon size="xs" asChild>
              <LuExternalLink />
            </Icon>
          </ChakraLink>
        </Tabs.Trigger>
      );
    }

    return (
      <Tabs.Trigger
        value={pageId}
        asChild
        minHeight="fit-content"
        justifyContent="start"
      >
        <Text asChild textStyle="bodyEmphasis">
          <Link href={linkTarget.href}>{label}</Link>
        </Text>
      </Tabs.Trigger>
    );
  }

  return (
    <Tabs.Trigger
      value={pageId}
      asChild
      minHeight="fit-content"
      justifyContent="start"
    >
      <TabTarget
        tabKey={pageId}
        currentPath={currentPage}
        href={route({
          pathname: "/panel/[panelId]/[page]",
          query: { panelId, page: pageId },
        })}
        prefetch={false}
        textStyle="bodyEmphasis"
      >
        {label}
      </TabTarget>
    </Tabs.Trigger>
  );
}

function MobileMenuItemLink({
  panelId,
  pageId,
  label,
}: {
  panelId: PanelId;
  pageId: PanelPageId;
  label: string;
}) {
  const linkTarget = getPanelPageLinkTarget(pageId);

  if (linkTarget?.kind === "rails") {
    return (
      <RailsLink
        href={linkTarget.href}
        unstyled
        target="_blank"
        rel="noopener noreferrer"
        display="inline-flex"
        alignItems="center"
        justifyContent="space-between"
        width="full"
        gap="2"
      >
        {label}
        <Icon size="xs" asChild>
          <LuExternalLink />
        </Icon>
      </RailsLink>
    );
  }

  if (linkTarget?.kind === "link") {
    if (isExternalHref(linkTarget.href)) {
      return (
        <ChakraLink
          href={linkTarget.href}
          unstyled
          target="_blank"
          rel="noopener noreferrer"
          display="inline-flex"
          alignItems="center"
          justifyContent="space-between"
          width="full"
          gap="2"
        >
          {label}
          <Icon size="xs" asChild>
            <LuExternalLink />
          </Icon>
        </ChakraLink>
      );
    }

    return <Link href={linkTarget.href}>{label}</Link>;
  }

  return (
    <Link
      href={route({
        pathname: "/panel/[panelId]/[page]",
        query: { panelId, page: pageId },
      })}
      prefetch={false}
    >
      {label}
    </Link>
  );
}

export default function PanelSidebar({
  panelId,
  accessiblePanels,
}: {
  panelId: PanelId;
  accessiblePanels: readonly PanelId[];
}) {
  const { t } = useT();
  const pathname = publicPathname(usePathname());
  const currentPage = pathname.split("/")[3] ?? "";
  const pageIds = getPanelPageIds(panelId);

  const currentPageLabel = isPanelPageId(currentPage)
    ? t(PANEL_PAGES[currentPage].labelKey)
    : t("panel.navigation");

  return (
    <>
      <Stack
        direction={{ base: "column", sm: "row" }}
        gap="2"
        mb="4"
        width="full"
        hideFrom="md"
      >
        <Box flex="1">
          <PanelSwitcher
            panelId={panelId}
            accessiblePanels={accessiblePanels}
            currentPage={currentPage}
            t={t}
          />
        </Box>
        {pageIds.length > 0 && (
          <Box flex="1">
            <Menu.Root positioning={{ placement: "bottom-start" }}>
              <Menu.Trigger asChild>
                <Button
                  variant="outline"
                  width="full"
                  justifyContent="space-between"
                  aria-label={t("panel.navigation")}
                >
                  <Text truncate>{currentPageLabel}</Text>
                  <Icon size="sm" asChild>
                    <LuChevronDown />
                  </Icon>
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content>
                    {pageIds.map((pageId) => {
                      const isActivePage = pageId === currentPage;

                      return (
                        <Menu.Item
                          key={pageId}
                          value={pageId}
                          asChild
                          bg={isActivePage ? "bg.subtle" : undefined}
                          fontWeight={isActivePage ? "bold" : undefined}
                        >
                          <MobileMenuItemLink
                            panelId={panelId}
                            pageId={pageId}
                            label={t(PANEL_PAGES[pageId].labelKey)}
                          />
                        </Menu.Item>
                      );
                    })}
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Box>
        )}
      </Stack>

      <VStack
        align="stretch"
        width="fit-content"
        minW="3xs"
        height="fit-content"
        position="sticky"
        top="3"
        gap="3"
        hideBelow="md"
      >
        <PanelSwitcher
          panelId={panelId}
          accessiblePanels={accessiblePanels}
          currentPage={currentPage}
          t={t}
        />
        <Separator />
        <Tabs.List width="full" textAlign="start" gap="1" position="static">
          {pageIds.map((pageId) => (
            <DesktopSidebarItem
              key={pageId}
              panelId={panelId}
              pageId={pageId}
              currentPage={currentPage}
              label={t(PANEL_PAGES[pageId].labelKey)}
            />
          ))}
        </Tabs.List>
      </VStack>
    </>
  );
}
