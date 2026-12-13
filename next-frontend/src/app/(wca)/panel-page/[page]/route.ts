import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { railsHref } from "@/components/RailsLink";
import { getAccessiblePanels } from "@/lib/wca/panel/access.server";
import {
  findFirstPanelForPage,
  getPanelPageLinkTarget,
  isExternalHref,
  isPanelPageId,
} from "@/lib/wca/panel/panels";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ page: string }> },
) {
  const { page } = await params;

  if (!isPanelPageId(page)) {
    return new NextResponse(null, { status: 404 });
  }

  const accessiblePanels = await getAccessiblePanels();
  const panelId = findFirstPanelForPage(accessiblePanels, page);

  if (!panelId) {
    return new NextResponse(null, { status: 401 });
  }

  const query = request.nextUrl.search;
  const linkTarget = getPanelPageLinkTarget(page);

  if (linkTarget?.kind === "rails") {
    const destination = new URL(linkTarget.href, railsHref("/"));
    destination.search = query;
    redirect(destination.href);
  }

  if (linkTarget?.kind === "link") {
    const destination = isExternalHref(linkTarget.href)
      ? linkTarget.href
      : `${linkTarget.href}${query}`;
    redirect(destination);
  }

  redirect(`/panel/${panelId}/${page}${query}`);
}
