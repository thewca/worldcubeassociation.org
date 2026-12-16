import PermissionCheck from "@/components/PermissionCheck";
import { getResultByRound } from "@/lib/wca/live/getResultsByRound";
import DoubleCheck from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/double-check/DoubleCheck";
import { LiveResultProvider } from "@/providers/LiveResultProvider";
import { LiveResultAdminProvider } from "@/providers/LiveResultAdminProvider";

import OpenapiError from "@/components/ui/openapiError";
import { getT } from "@/lib/i18n/get18n";
import { DateTime } from "luxon";
import RoundOpenCheck from "@/components/live/RoundOpenCheck";
import { RoundInfoProvider } from "@/providers/RoundInfoProvider";
import { Button, Stack } from "@chakra-ui/react";
import NextLink from "next/link";
import { route } from "nextjs-routes";
import { LuArrowLeft } from "react-icons/lu";

export default async function DoubleCheckPage({
  params,
}: {
  params: Promise<{ roundId: string; competitionId: string }>;
}) {
  const { roundId, competitionId } = await params;

  const { t } = await getT();

  const { data, error, response } = await getResultByRound(
    competitionId,
    roundId,
  );

  if (error) {
    return <OpenapiError response={response} t={t} />;
  }

  const { results, id } = data;

  const sortedResults = results.toSorted(
    (a, b) =>
      DateTime.fromISO(b.last_attempt_entered_at).toMillis() -
      DateTime.fromISO(a.last_attempt_entered_at).toMillis(),
  );

  return (
    <RoundInfoProvider roundId={id}>
      <RoundOpenCheck>
        <PermissionCheck
          requiredPermission="canScoretakeCompetition"
          item={competitionId}
        >
          <LiveResultProvider initialRound={data} competitionId={competitionId}>
            <LiveResultAdminProvider
              competitionId={competitionId}
              initialRegistrationId={sortedResults[0].registration_id}
              clearOnSubmit={false}
            >
              <Stack gap="4">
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
                <DoubleCheck results={sortedResults} />
              </Stack>
            </LiveResultAdminProvider>
          </LiveResultProvider>
        </PermissionCheck>
      </RoundOpenCheck>
    </RoundInfoProvider>
  );
}
