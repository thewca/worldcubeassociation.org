import { getRounds } from "@/lib/wca/live/getRounds";
import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import { getT } from "@/lib/i18n/get18n";
import OpenapiError from "@/components/ui/openapiError";
import { RoundsInfoProvider } from "@/providers/RoundInfoProvider";
import LiveCableDisconnect from "@/components/live/LiveCableDisconnect";
import LiveTabs from "@/components/competitions/LiveTabs";
import TabShell from "@/components/competitions/TabShell";
import LiveContentWrapper from "@/components/competitions/LiveContentWrapper";
import Loading from "@/components/ui/loading";
import { Suspense } from "react";

type LiveLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ competitionId: string }>;
};

export default function LiveLayout({ children, params }: LiveLayoutProps) {
  return (
    <Suspense fallback={<Loading />}>
      <LiveShell params={params}>{children}</LiveShell>
    </Suspense>
  );
}

async function LiveShell({ children, params }: LiveLayoutProps) {
  const { competitionId } = await params;
  const { t } = await getT();

  const [
    {
      data: competitionInfo,
      error: competitionError,
      response: competitionResponse,
    },
    { data: roundsData, error: roundsError, response: roundsResponse },
  ] = await Promise.all([
    getCompetitionInfo(competitionId),
    getRounds(competitionId),
  ]);

  if (competitionError)
    return <OpenapiError response={competitionResponse} t={t} />;

  if (roundsError) {
    return <OpenapiError response={roundsResponse} t={t} />;
  }

  return (
    <RoundsInfoProvider
      competitionId={competitionId}
      initialRounds={roundsData.rounds}
    >
      <TabShell menu={<LiveTabs competitionInfo={competitionInfo} />}>
        <LiveContentWrapper competitionInfo={competitionInfo}>
          <LiveCableDisconnect />
          {children}
        </LiveContentWrapper>
      </TabShell>
    </RoundsInfoProvider>
  );
}
