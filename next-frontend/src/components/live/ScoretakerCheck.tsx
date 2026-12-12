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
  const {
    data: permissions,
    isLoading,
    isLoadingError,
  } = usePermissionsQuery();

  if (isSessionPending || isLoading) {
    return <Loading />;
  }

  if (isLoadingError) {
    return <p>{t("errors.next_frontend.title")}</p>;
  }

  const canScoretake = permissions?.canScoretakeCompetition(competitionId);

  if (!canScoretake) {
    return <p>{t("errors.messages.no_permission")}</p>;
  }

  return children;
}
