"use client";

import { Tabs } from "@chakra-ui/react";
import { useParams, usePathname } from "next/navigation";
import _ from "lodash";
import PageContentSkeleton from "./PageContentSkeleton";
import TabMenuSkeleton from "./TabMenuSkeleton";

interface TabShellProps {
  menu: React.ReactNode;
  children: React.ReactNode;
}

export default function TabShell(props: TabShellProps) {
  const pathName = usePathname();
  const { competitionId } = useParams<"/competitions/[competitionId]">();

  const path = _.last(pathName.split("/"));
  const currentPath = !path || path === competitionId ? "general" : path;

  return <TabLayout {...props} value={currentPath} />;
}

export function TabShellSkeleton() {
  return (
    <TabLayout value="loading" menu={<TabMenuSkeleton />}>
      <PageContentSkeleton columns={1} />
    </TabLayout>
  );
}

function TabLayout({
  menu,
  children,
  value,
}: TabShellProps & { value: string }) {
  return (
    <Tabs.Root
      variant="enclosed"
      width="full"
      value={value}
      orientation="vertical"
      sideNav
      lazyMount
      unmountOnExit
    >
      {menu}
      {/* Tabs.Content is a flex item, which has `min-width: auto`.
       It will grow as wide as the table if not set to 0 so the Table scrolling will never trigger */}
      <Tabs.Content width="full" minWidth="0" value={value}>
        {children}
      </Tabs.Content>
    </Tabs.Root>
  );
}
