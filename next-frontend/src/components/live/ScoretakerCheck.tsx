"use client";

import { ReactNode } from "react";
import { useSession } from "@/auth.client";
import Loading from "@/components/ui/loading";
import { usePermissionsQuery } from "@/lib/hooks/usePermissionsQuery";
import { useT } from "@/lib/i18n/useI18n";

export default function ScoretakerCheck({
  competitionId,
  children,
}: {
  competitionId: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const { isPending: isSessionPending } = useSession();
  const { data: permissions, isLoading } = usePermissionsQuery();

  if (isSessionPending || isLoading) {
    return <Loading />;
  }

  if (!permissions?.canScoretakeCompetition(competitionId)) {
    return <p>{t("errors.messages.no_permission")}</p>;
  }

  return children;
}
