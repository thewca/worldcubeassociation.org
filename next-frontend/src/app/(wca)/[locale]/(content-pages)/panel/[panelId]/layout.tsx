import type { Metadata } from "next";
import { Suspense } from "react";
import { Box } from "@chakra-ui/react";
import PanelShell from "@/components/panel/PanelShell";
import PanelSidebar from "@/components/panel/PanelSidebar";
import TabMenuSkeleton from "@/components/competitions/TabMenuSkeleton";
import PageContentSkeleton from "@/components/competitions/PageContentSkeleton";
import { requirePanelAccess } from "@/lib/wca/panel/access.server";
import { isPanelId, PANELS } from "@/lib/wca/panel/panels";
import { getT } from "@/lib/i18n/get18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ panelId: string }>;
}): Promise<Metadata> {
  const { panelId } = await params;

  if (!isPanelId(panelId)) {
    return {};
  }

  const { t } = await getT();

  return {
    title: t(PANELS[panelId].labelKey),
  };
}

async function PanelSidebarLoader({
  params,
}: {
  params: Promise<{ panelId: string }>;
}) {
  const { panelId: rawPanelId } = await params;
  const { panelId, accessiblePanels } = await requirePanelAccess(rawPanelId);

  return <PanelSidebar panelId={panelId} accessiblePanels={accessiblePanels} />;
}

export default async function PanelLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ panelId: string }>;
}) {
  return (
    <Box width="full">
      <PanelShell
        sidebar={
          <Suspense fallback={<TabMenuSkeleton />}>
            <PanelSidebarLoader params={params} />
          </Suspense>
        }
      >
        <Suspense fallback={<PageContentSkeleton columns={1} />}>
          {children}
        </Suspense>
      </PanelShell>
    </Box>
  );
}
