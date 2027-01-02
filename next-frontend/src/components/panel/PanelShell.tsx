"use client";

import { Tabs } from "@chakra-ui/react";
import { usePathname } from "next/navigation";
import { publicPathname } from "@/lib/i18n/publicPathname";

export default function PanelShell({
  sidebar,
  children,
}: {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = publicPathname(usePathname());
  const segments = pathname.split("/");
  // Pathname is `/panel/<panelId>/<page>`, so the 4th segment is the active page slug.
  const currentPage = segments[3] ?? "";

  return (
    <Tabs.Root
      variant="enclosed"
      width="full"
      value={currentPage}
      orientation="vertical"
      sideNav
      lazyMount
      unmountOnExit
    >
      {sidebar}
      {/* Tabs.Content is a flex item with `min-width: auto`; setting `minWidth="0"` lets wide
          tables scroll instead of overflowing the layout. */}
      <Tabs.Content width="full" minWidth="0" value={currentPage}>
        {children}
      </Tabs.Content>
    </Tabs.Root>
  );
}
