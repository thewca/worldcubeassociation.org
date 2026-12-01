import React from "react";

import { getCompetitionPermissions } from "@/lib/wca/permissions.server";
import { getT } from "@/lib/i18n/get18n";
import { components } from "@/types/openapi";

export default async function PermissionCheck({
  children,
  requiredPermission,
  competitionId,
}: {
  children: React.ReactNode;
  requiredPermission: keyof components["schemas"]["V1CompetitionPermissions"];
  competitionId: string;
}) {
  const competitionPermissions = await getCompetitionPermissions(competitionId);

  if (competitionPermissions?.[requiredPermission]) {
    return children;
  }

  const { t } = await getT();

  return <p>{t("errors.messages.no_permission")}</p>;
}
