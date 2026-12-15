import { redirect } from "next/navigation";
import { railsHref } from "@/components/RailsLink";
import { requirePanelPage } from "@/lib/wca/panel/access.server";
import {
  classicPanelPageHref,
  getPanelPageLinkTarget,
} from "@/lib/wca/panel/panels";

export default async function PanelPageFallback({
  params,
  searchParams,
}: {
  params: Promise<{ panelId: string; page: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { panelId: rawPanelId, page: rawPageId } = await params;
  const resolvedSearchParams = await searchParams;
  const { panelId, pageId } = await requirePanelPage(rawPanelId, rawPageId);
  const linkTarget = getPanelPageLinkTarget(pageId);

  if (linkTarget?.kind === "rails") {
    redirect(railsHref(linkTarget.href));
  }

  if (linkTarget?.kind === "link") {
    redirect(linkTarget.href);
  }

  redirect(classicPanelPageHref(panelId, pageId, resolvedSearchParams));
}
