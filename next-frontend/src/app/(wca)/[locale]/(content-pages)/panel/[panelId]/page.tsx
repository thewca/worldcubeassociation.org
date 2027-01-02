import { redirect } from "next/navigation";
import { route } from "nextjs-routes";
import { railsHref } from "@/components/RailsLink";
import { requirePanelAccess } from "@/lib/wca/panel/access.server";
import {
  classicPanelPageHref,
  getPanelPageIds,
  getPanelPageLinkTarget,
} from "@/lib/wca/panel/panels";

export default async function PanelIndexPage({
  params,
}: {
  params: Promise<{ panelId: string }>;
}) {
  const { panelId: rawPanelId } = await params;
  const { panelId } = await requirePanelAccess(rawPanelId);
  const firstPage = getPanelPageIds(panelId)[0];

  if (!firstPage) {
    redirect(classicPanelPageHref(panelId));
  }

  const linkTarget = getPanelPageLinkTarget(firstPage);

  if (linkTarget?.kind === "rails") {
    redirect(railsHref(linkTarget.href));
  }

  if (linkTarget?.kind === "link") {
    redirect(linkTarget.href);
  }

  redirect(
    route({
      pathname: "/panel/[panelId]/[page]",
      query: { panelId, page: firstPage },
    }),
  );
}
