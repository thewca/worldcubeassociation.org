import React, { Suspense } from "react";
import {
  Box,
  Button,
  Collapsible,
  HStack,
  IconButton,
  Menu,
  Separator,
  Text,
  VStack,
  Icon,
} from "@chakra-ui/react";
import Link from "next/link";
import { getSession } from "@/auth";
import { RefreshRouteOnSave } from "@/components/RefreshRouteOnSave";
import {
  ColorModeButton,
  ColorModeMobileNavButton,
} from "@/components/ui/color-mode";
import { LuChevronDown, LuExternalLink, LuMenu } from "react-icons/lu";
import LanguageSelector from "@/components/ui/languageSelector";
import IconDisplay from "@/components/IconDisplay";
import type { IconName } from "@/types/payload";
import AvatarMenu, { AvatarMenuSkeleton } from "@/components/ui/avatarMenu";
import getPermissions from "@/lib/wca/permissions.server";
import WCALogo from "@/components/WCALogo";
import WcaSearch from "@/components/SearchBar/WcaSearch";
import {
  MobileNavButton,
  MobileNavLink,
  MobileNavRoot,
} from "@/components/MobileNav";
import { getCachedGlobal } from "@/lib/payload/globals";
import { getT } from "@/lib/i18n/get18n";

type NavbarEntry<K extends string = "displayText"> = {
  [P in K]: string;
} & {
  displayIcon?: IconName;
};

function TextWrapper<K extends string>({
  navbarEntry,
  entryKey,
  hideResponsive = false,
}: {
  navbarEntry: NavbarEntry<K>;
  entryKey: K;
  hideResponsive?: boolean;
}) {
  return (
    <>
      {navbarEntry.displayIcon && (
        <Icon asChild hideBelow="2xl">
          <IconDisplay name={navbarEntry.displayIcon} />
        </Icon>
      )}
      <Box
        as="span"
        hideBelow={hideResponsive && navbarEntry.displayIcon ? "xl" : undefined}
      >
        {navbarEntry[entryKey]}
      </Box>
    </>
  );
}

type LinkNavbarEntry<T> = NavbarEntry & {
  targetLink: T;
};

const LINK_EXTERNAL_PROPS: React.ComponentPropsWithoutRef<"a"> = {
  target: "_blank",
  rel: "noopener noreferrer",
};

function LinkWrapper<T extends string>({
  navbarEntry,
  linkComponent: LinkComponent,
  isExternal = LinkComponent === "a",
  hideResponsive = false,
  ...extraProps
}: {
  navbarEntry: LinkNavbarEntry<T>;
  linkComponent: React.ComponentType<{ href: T; prefetch?: boolean }> | "a";
  isExternal?: boolean;
  hideResponsive?: boolean;
} & React.ComponentPropsWithoutRef<"a">) {
  const externalProps = isExternal ? LINK_EXTERNAL_PROPS : {};
  const prefetchProps = LinkComponent === "a" ? {} : { prefetch: false };

  return (
    <LinkComponent
      {...extraProps}
      {...externalProps}
      {...prefetchProps}
      href={navbarEntry.targetLink}
    >
      <TextWrapper
        navbarEntry={navbarEntry}
        entryKey="displayText"
        hideResponsive={hideResponsive}
      />
      {isExternal && (
        <Icon size="xs" asChild>
          <LuExternalLink />
        </Icon>
      )}
    </LinkComponent>
  );
}

const LIVE_RESULT_BETA = !!process.env.LIVE_RESULT_BETA;

async function SessionAvatarMenu() {
  const { lng } = await getT();

  const [session, permissions, avatarMenu] = await Promise.all([
    getSession(),
    getPermissions().then((p) => p?.permissions),
    getCachedGlobal("avatar-menu", lng),
  ]);

  return (
    <AvatarMenu
      session={session}
      cmsEntries={avatarMenu.entries}
      permissions={permissions}
    />
  );
}

export default async function Navbar() {
  const { t, lng } = await getT();

  const [navbar, socialLinksGlobal] = await Promise.all([
    getCachedGlobal("nav", lng),
    getCachedGlobal("social-links", lng),
  ]);

  const socialLinks = socialLinksGlobal.links ?? [];

  // Prevent people part of the Live Results Beta to escape onto the payload pages
  const navbarEntries = LIVE_RESULT_BETA ? [] : navbar.entry;
  const showEmptyMessage = !LIVE_RESULT_BETA && navbarEntries.length === 0;

  return (
    <Box
      data-testid="header-navbar"
      position="sticky"
      top={0}
      zIndex={2}
      containerType="scroll-state"
    >
      <Box
        borderBottom="md"
        borderColor="border"
        bg="bg"
        transition="background-color 0.2s ease, backdrop-filter 0.2s ease"
        _motionReduce={{ transition: "none" }}
        css={{
          "@container scroll-state(stuck: top)": {
            bg: "bg/80",
            backdropFilter: "blur(10px) saturate(1.2)",
          },
        }}
      >
        <RefreshRouteOnSave />
        <MobileNavRoot>
          <HStack
            ps={3.5}
            pe={1.5}
            py={3}
            justifyContent="space-between"
            transition="padding 0.2s ease"
            _motionReduce={{ transition: "none" }}
            css={{
              "@container scroll-state(stuck: top)": {
                py: "1.5",
              },
            }}
          >
            <HStack>
              {!LIVE_RESULT_BETA && <WCALogo />}
              <Box hideFrom="xl">
                <Collapsible.Trigger asChild>
                  <IconButton
                    variant="ghost"
                    aria-label={t("layouts.navigation.toggle_navigation")}
                  >
                    <Icon size="lg" asChild>
                      <LuMenu />
                    </Icon>
                  </IconButton>
                </Collapsible.Trigger>
              </Box>
              <HStack hideBelow="xl" gap={0}>
                {navbarEntries.map((navbarEntry) => (
                  <React.Fragment key={navbarEntry.id}>
                    {navbarEntry.blockType === "LinkItem" && (
                      <Button asChild variant="ghost" size="sm" px="2">
                        <LinkWrapper
                          navbarEntry={navbarEntry}
                          linkComponent={Link}
                          hideResponsive
                        />
                      </Button>
                    )}
                    {navbarEntry.blockType === "ExternalLinkItem" && (
                      <Button asChild variant="ghost" size="sm" px="2">
                        <LinkWrapper
                          navbarEntry={navbarEntry}
                          linkComponent="a"
                          hideResponsive
                        />
                      </Button>
                    )}
                    {navbarEntry.blockType === "NavDropdown" && (
                      <Menu.Root>
                        <Menu.Trigger asChild>
                          <Button variant="ghost" size="sm" px="2">
                            <TextWrapper
                              navbarEntry={navbarEntry}
                              entryKey="title"
                              hideResponsive
                            />
                            <LuChevronDown />
                          </Button>
                        </Menu.Trigger>
                        <Menu.Positioner>
                          <Menu.Content>
                            {navbarEntry.entries.map((subEntry) => (
                              <React.Fragment key={subEntry.id}>
                                {subEntry.blockType === "LinkItem" && (
                                  <Menu.Item
                                    value={`${navbarEntry.id}/${subEntry.id}`}
                                    asChild
                                  >
                                    <LinkWrapper
                                      navbarEntry={subEntry}
                                      linkComponent={Link}
                                    />
                                  </Menu.Item>
                                )}
                                {subEntry.blockType === "ExternalLinkItem" && (
                                  <Menu.Item
                                    value={`${navbarEntry.id}/${subEntry.id}`}
                                    asChild
                                  >
                                    <LinkWrapper
                                      navbarEntry={subEntry}
                                      linkComponent="a"
                                    />
                                  </Menu.Item>
                                )}
                                {subEntry.blockType === "VisualDivider" && (
                                  <Menu.Separator />
                                )}
                                {subEntry.blockType === "NestedDropdown" && (
                                  <Menu.Root
                                    positioning={{
                                      placement: "right-start",
                                      gutter: -2,
                                    }}
                                  >
                                    <Menu.TriggerItem>
                                      {subEntry.title}
                                    </Menu.TriggerItem>
                                    <Menu.Positioner>
                                      <Menu.Content>
                                        {subEntry.entries.map((nestedEntry) => (
                                          <React.Fragment key={nestedEntry.id}>
                                            {nestedEntry.blockType ===
                                              "LinkItem" && (
                                              <Menu.Item
                                                value={`${navbarEntry.id}/${subEntry.id}/${nestedEntry.id}`}
                                                asChild
                                              >
                                                <LinkWrapper
                                                  navbarEntry={nestedEntry}
                                                  linkComponent={Link}
                                                />
                                              </Menu.Item>
                                            )}
                                            {nestedEntry.blockType ===
                                              "ExternalLinkItem" && (
                                              <Menu.Item
                                                value={`${navbarEntry.id}/${subEntry.id}/${nestedEntry.id}`}
                                                asChild
                                              >
                                                <LinkWrapper
                                                  navbarEntry={nestedEntry}
                                                  linkComponent="a"
                                                />
                                              </Menu.Item>
                                            )}
                                          </React.Fragment>
                                        ))}
                                      </Menu.Content>
                                    </Menu.Positioner>
                                  </Menu.Root>
                                )}
                              </React.Fragment>
                            ))}
                          </Menu.Content>
                        </Menu.Positioner>
                      </Menu.Root>
                    )}
                    {navbarEntry.blockType === "SocialsMenu" &&
                      socialLinks.length > 0 && (
                        <Menu.Root>
                          <Menu.Trigger asChild>
                            <Button variant="ghost" size="sm">
                              <TextWrapper
                                navbarEntry={{
                                  ...navbarEntry,
                                  displayIcon: "External Link",
                                }}
                                entryKey="label"
                                hideResponsive
                              />
                              <LuChevronDown />
                            </Button>
                          </Menu.Trigger>
                          <Menu.Positioner>
                            <Menu.Content>
                              {socialLinks.map((item) => (
                                <Menu.Item
                                  key={item.id}
                                  value={item.id ?? item.targetLink}
                                  asChild
                                >
                                  <LinkWrapper
                                    navbarEntry={item}
                                    linkComponent="a"
                                  />
                                </Menu.Item>
                              ))}
                            </Menu.Content>
                          </Menu.Positioner>
                        </Menu.Root>
                      )}
                  </React.Fragment>
                ))}
              </HStack>
            </HStack>
            <Box flex="1" px={{ base: 0, md: 2 }}>
              {!LIVE_RESULT_BETA && <WcaSearch />}
            </Box>
            <HStack>
              {showEmptyMessage && (
                <Text hideBelow="md">
                  {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                  Oh no, there are no navbar items!
                </Text>
              )}
              <Box hideBelow="md">
                <ColorModeButton />
              </Box>
              <Box hideBelow="md">
                <LanguageSelector />
              </Box>
              <Box hideBelow="md">
                <Suspense fallback={<AvatarMenuSkeleton />}>
                  <SessionAvatarMenu />
                </Suspense>
              </Box>
            </HStack>
          </HStack>

          <Box hideFrom="xl">
            <Collapsible.Content>
              <VStack align="stretch" px={3.5} pt={1} pb={1.5} gap={1}>
                {showEmptyMessage && (
                  <Text>
                    {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                    Oh no, there are no navbar items!
                  </Text>
                )}
                {navbarEntries.map((navbarEntry) => (
                  <React.Fragment key={navbarEntry.id}>
                    {navbarEntry.blockType === "LinkItem" && (
                      <MobileNavLink>
                        <LinkWrapper
                          navbarEntry={navbarEntry}
                          linkComponent={Link}
                        />
                      </MobileNavLink>
                    )}
                    {navbarEntry.blockType === "ExternalLinkItem" && (
                      <MobileNavLink>
                        <LinkWrapper
                          navbarEntry={navbarEntry}
                          linkComponent="a"
                        />
                      </MobileNavLink>
                    )}
                    {navbarEntry.blockType === "NavDropdown" && (
                      <Collapsible.Root
                        overflowPadding
                        display="flex"
                        flexDirection="column"
                      >
                        <Collapsible.Trigger asChild>
                          <MobileNavButton>
                            <TextWrapper
                              navbarEntry={navbarEntry}
                              entryKey="title"
                            />
                            <Collapsible.Indicator ms="auto">
                              <LuChevronDown />
                            </Collapsible.Indicator>
                          </MobileNavButton>
                        </Collapsible.Trigger>
                        <Collapsible.Content>
                          <VStack align="stretch" ps={2} gap={1} py={1}>
                            {navbarEntry.entries.map((subEntry) => (
                              <React.Fragment key={subEntry.id}>
                                {subEntry.blockType === "LinkItem" && (
                                  <MobileNavLink>
                                    <LinkWrapper
                                      navbarEntry={subEntry}
                                      linkComponent={Link}
                                    />
                                  </MobileNavLink>
                                )}
                                {subEntry.blockType === "ExternalLinkItem" && (
                                  <MobileNavLink>
                                    <LinkWrapper
                                      navbarEntry={subEntry}
                                      linkComponent="a"
                                    />
                                  </MobileNavLink>
                                )}
                                {subEntry.blockType === "VisualDivider" && (
                                  <Separator />
                                )}
                                {subEntry.blockType === "NestedDropdown" && (
                                  <Collapsible.Root
                                    overflowPadding
                                    display="flex"
                                    flexDirection="column"
                                  >
                                    <Collapsible.Trigger asChild>
                                      <MobileNavButton>
                                        {subEntry.title}
                                        <Collapsible.Indicator ms="auto">
                                          <LuChevronDown />
                                        </Collapsible.Indicator>
                                      </MobileNavButton>
                                    </Collapsible.Trigger>
                                    <Collapsible.Content>
                                      <VStack
                                        align="stretch"
                                        ps={2}
                                        gap={1}
                                        py={1}
                                      >
                                        {subEntry.entries.map((nestedEntry) => (
                                          <React.Fragment key={nestedEntry.id}>
                                            {nestedEntry.blockType ===
                                              "LinkItem" && (
                                              <MobileNavLink>
                                                <LinkWrapper
                                                  navbarEntry={nestedEntry}
                                                  linkComponent={Link}
                                                />
                                              </MobileNavLink>
                                            )}
                                            {nestedEntry.blockType ===
                                              "ExternalLinkItem" && (
                                              <MobileNavLink>
                                                <LinkWrapper
                                                  navbarEntry={nestedEntry}
                                                  linkComponent="a"
                                                />
                                              </MobileNavLink>
                                            )}
                                          </React.Fragment>
                                        ))}
                                      </VStack>
                                    </Collapsible.Content>
                                  </Collapsible.Root>
                                )}
                              </React.Fragment>
                            ))}
                          </VStack>
                        </Collapsible.Content>
                      </Collapsible.Root>
                    )}
                    {navbarEntry.blockType === "SocialsMenu" &&
                      socialLinks.length > 0 && (
                        <Collapsible.Root
                          overflowPadding
                          display="flex"
                          flexDirection="column"
                        >
                          <Collapsible.Trigger asChild>
                            <MobileNavButton>
                              <TextWrapper
                                navbarEntry={{
                                  ...navbarEntry,
                                  displayIcon: "External Link",
                                }}
                                entryKey="label"
                              />
                              <Collapsible.Indicator ms="auto">
                                <LuChevronDown />
                              </Collapsible.Indicator>
                            </MobileNavButton>
                          </Collapsible.Trigger>
                          <Collapsible.Content>
                            <VStack align="stretch" ps={2} gap={1} py={1}>
                              {socialLinks.map((item) => (
                                <MobileNavLink key={item.id}>
                                  <LinkWrapper
                                    navbarEntry={item}
                                    linkComponent="a"
                                  />
                                </MobileNavLink>
                              ))}
                            </VStack>
                          </Collapsible.Content>
                        </Collapsible.Root>
                      )}
                  </React.Fragment>
                ))}
                {/* From `md` upwards these already sit in the top bar, so without this the open
                  drawer shows a second color mode toggle, language selector and avatar. */}
                <Separator hideFrom="md" />
                <VStack align="stretch" hideFrom="md" gap={1}>
                  <ColorModeMobileNavButton />
                  <LanguageSelector />
                  <Suspense fallback={<AvatarMenuSkeleton />}>
                    <SessionAvatarMenu />
                  </Suspense>
                </VStack>
              </VStack>
            </Collapsible.Content>
          </Box>
        </MobileNavRoot>
      </Box>
    </Box>
  );
}
