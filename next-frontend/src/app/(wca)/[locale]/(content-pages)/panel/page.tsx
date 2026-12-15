import { redirect } from "next/navigation";
import { route } from "nextjs-routes";
import { getAccessiblePanels } from "@/lib/wca/panel/access.server";

export default async function PanelRootPage() {
  const accessiblePanels = await getAccessiblePanels();
  const firstPanel = accessiblePanels[0];

  if (!firstPanel) {
    redirect("/");
  }

  redirect(
    route({ pathname: "/panel/[panelId]", query: { panelId: firstPanel } }),
  );
}
