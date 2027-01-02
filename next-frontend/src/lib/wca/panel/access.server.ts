import { notFound, redirect } from "next/navigation";
import getPermissions from "@/lib/wca/permissions.server";
import { isPanelId, isPanelPageId, panelHasPage, type PanelId } from "./panels";

export async function getAccessiblePanels(): Promise<PanelId[]> {
  const permissions = await getPermissions();
  const rawPanels = permissions?.permissions?.can_access_panels.scope ?? [];

  return rawPanels.filter(isPanelId);
}

export async function requirePanelAccess(rawPanelId: string) {
  if (!isPanelId(rawPanelId)) {
    notFound();
  }

  const permissions = await getPermissions();

  if (!permissions?.canAccessPanel(rawPanelId)) {
    redirect("/");
  }

  const accessiblePanels = (
    permissions.permissions?.can_access_panels.scope ?? []
  ).filter(isPanelId);

  return {
    panelId: rawPanelId,
    permissions,
    accessiblePanels,
  };
}

export async function requirePanelPage(rawPanelId: string, rawPageId: string) {
  const access = await requirePanelAccess(rawPanelId);

  if (!isPanelPageId(rawPageId) || !panelHasPage(access.panelId, rawPageId)) {
    notFound();
  }

  return {
    ...access,
    pageId: rawPageId,
  };
}
