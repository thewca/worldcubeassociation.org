import { Alert, Stack } from "@chakra-ui/react";
import { getT } from "@/lib/i18n/get18n";
import OpenapiError from "@/components/ui/openapiError";
import { getCompetitionMenuData } from "@/lib/competitionMenu/getCompetitionMenuData";
import { getCompetitionWarnings } from "@/lib/wca/competitions/getCompetitionWarnings";
import { translateMessage } from "@/lib/i18n/translateMessage";

export default async function CompetitionWarnings({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;
  const { t } = await getT();

  const [menu, warningsResponse] = await Promise.all([
    getCompetitionMenuData(competitionId),
    getCompetitionWarnings(competitionId),
  ]);

  // `CompetitionMenu` already renders the error for this same cached request.
  if (!menu.ok) return null;

  if (warningsResponse.error) {
    return <OpenapiError t={t} response={warningsResponse.response} />;
  }

  const warnings = warningsResponse.data;
  const isCancelled = menu.competitionInfo.status === "cancelled";

  const hasBanners = isCancelled || warnings.length > 0;

  if (!hasBanners) return null;

  return (
    <Stack gap="2" marginBottom="4">
      {isCancelled && (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Description>
            {t("competitions.messages.cancelled")}
          </Alert.Description>
        </Alert.Root>
      )}
      {warnings.map((warning) => (
        <Alert.Root key={warning.id} status="warning">
          <Alert.Indicator />
          <Alert.Description>{translateMessage(t, warning)}</Alert.Description>
        </Alert.Root>
      ))}
    </Stack>
  );
}
