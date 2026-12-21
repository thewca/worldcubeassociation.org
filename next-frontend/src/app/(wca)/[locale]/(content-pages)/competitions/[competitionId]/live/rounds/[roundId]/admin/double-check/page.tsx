import PermissionCheck from "@/components/PermissionCheck";
import { getResultByRound } from "@/lib/wca/live/getResultsByRound";
import DoubleCheck from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/double-check/DoubleCheck";
import { LiveResultProvider } from "@/providers/LiveResultProvider";
import { LiveResultAdminProvider } from "@/providers/LiveResultAdminProvider";

import OpenapiError from "@/components/ui/openapiError";
import { getT } from "@/lib/i18n/get18n";
import { Button, VStack } from "@chakra-ui/react";
import { getSession } from "@/auth";
import { serializableServerClientWithToken } from "@/lib/wca/wcaAPI";
import ScoretakerFilter from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/double-check/ScoretakerFilter";
import RoundOpenCheck from "@/components/live/RoundOpenCheck";
import { RoundInfoProvider } from "@/providers/RoundInfoProvider";
import NextLink from "next/link";
import { route } from "nextjs-routes";
import { LuArrowLeft } from "react-icons/lu";

export default async function DoubleCheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ roundId: string; competitionId: string }>;
  searchParams: Promise<{ user_id?: string }>;
}) {
  const { roundId, competitionId } = await params;
  const { user_id: userId } = await searchParams;

  const { t } = await getT();
  const session = await getSession();

  if (!session) {
    return <p>{t("api.login_message")}</p>;
  }

  const { data, error, response } = await getResultByRound(
    competitionId,
    roundId,
  );

  if (error) {
    return <OpenapiError response={response} t={t} />;
  }

  const doubleCheckRequest = await serializableServerClientWithToken(
    session.accessToken,
  ).GET("/v1/competitions/{competitionId}/live/rounds/{roundId}/double_check", {
    params: {
      path: { competitionId, roundId },
      query: { user_id: userId ? Number(userId) : undefined },
    },
  });

  if (doubleCheckRequest.error) {
    return <OpenapiError response={doubleCheckRequest.response} t={t} />;
  }

  const { results, scoretakers } = doubleCheckRequest.data;

  return (
    <RoundInfoProvider roundId={data.id}>
      <RoundOpenCheck>
        <PermissionCheck
          requiredPermission="canScoretakeCompetition"
          item={competitionId}
        >
          <VStack gap="6" alignItems="stretch">
            <Button asChild variant="outline" alignSelf="start">
              <NextLink
                href={route({
                  pathname:
                    "/competitions/[competitionId]/live/rounds/[roundId]/admin",
                  query: { competitionId, roundId },
                })}
              >
                <LuArrowLeft />
                {t("competitions.live.admin.admin_view")}
              </NextLink>
            </Button>
            <ScoretakerFilter
              competitionId={competitionId}
              roundId={roundId}
              scoretakers={scoretakers}
              selectedUserId={userId}
            />
            <LiveResultProvider
              initialRound={data}
              competitionId={competitionId}
            >
              {/* Remount on filter change so the pager starts again at the newest result */}
              <LiveResultAdminProvider
                key={userId}
                competitionId={competitionId}
                initialRegistrationId={results[0]?.registration_id}
                clearOnSubmit={false}
              >
                <DoubleCheck results={results} />
              </LiveResultAdminProvider>
            </LiveResultProvider>
          </VStack>
        </PermissionCheck>
      </RoundOpenCheck>
    </RoundInfoProvider>
  );
}
