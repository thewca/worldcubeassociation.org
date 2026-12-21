import CompetitionMenu, {
  AwaitingResultsAlert,
} from "@/components/competitions/CompetitionMenu";
import CompetitionWarnings from "@/components/competitions/CompetitionWarnings";
import TabShell, { TabShellSkeleton } from "@/components/competitions/TabShell";
import TabMenuSkeleton from "@/components/competitions/TabMenuSkeleton";
import { Box } from "@chakra-ui/react";
import { Suspense } from "react";
import PageContent from "@/components/competitions/PageContentWrapper";
import PageContentSkeleton from "@/components/competitions/PageContentSkeleton";

export default async function CompetitionTabsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ competitionId: string }>;
}) {
  // The competition page layout is very card-heave, and Chakra cards bring their own padding.
  //   So we subtract a little bit of the global padding that we had previously applied to shared pages.
  // width=full so tables won't overflow a tab
  return (
    <Box marginTop="-3" width="full">
      <Suspense fallback={<TabShellSkeleton />}>
        <TabShell
          menu={
            <Suspense fallback={<TabMenuSkeleton />}>
              <CompetitionMenu params={params} />
            </Suspense>
          }
        >
          <Suspense>
            <CompetitionWarnings params={params} />
          </Suspense>
          <Suspense>
            <AwaitingResultsAlert params={params} />
          </Suspense>
          <Suspense fallback={<PageContentSkeleton columns={1} />}>
            <PageContent params={params}>{children}</PageContent>
          </Suspense>
        </TabShell>
      </Suspense>
    </Box>
  );
}
