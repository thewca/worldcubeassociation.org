"use client";

import { duringCompetitionTabs } from "@/lib/wca/competitions/tabs";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";
import { components } from "@/types/openapi";
import Content from "./PageContent";
import { usePathname } from "next/navigation";

const ROUND_PAGE_PATH = /\/live\/rounds\/[^/]+(\/admin(\/double-check)?)?\/?$/;

export default function LiveContentWrapper({
  competitionInfo,
  children,
}: {
  competitionInfo: components["schemas"]["V1CompetitionInfo"];
  children: React.ReactNode;
}) {
  const { rounds } = useAllRoundsInfo();
  const tabs = duringCompetitionTabs(competitionInfo, rounds);
  const pathname = usePathname();

  return (
    <Content
      tabs={tabs}
      competition={competitionInfo}
      hideHeader={ROUND_PAGE_PATH.test(pathname)}
    >
      {children}
    </Content>
  );
}
