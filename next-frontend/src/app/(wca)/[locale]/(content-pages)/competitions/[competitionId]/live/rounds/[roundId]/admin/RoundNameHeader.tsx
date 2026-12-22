"use client";

import { PageHeader } from "@/components/competitions/PageContent";
import { useT } from "@/lib/i18n/useI18n";
import { useRoundName } from "@/lib/wca/live/getRoundName";

export default function RoundNameHeader() {
  const roundName = useRoundName();
  const { t } = useT();

  return (
    <PageHeader
      title={t("competitions.live.scoretaking_title", {
        round_name: roundName,
      })}
    />
  );
}
