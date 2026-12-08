import { Card, Text } from "@chakra-ui/react";
import CompetitionPodiums from "@/components/competitions/CompetitionPodiums";
import { getPodiums } from "@/lib/wca/competitions/getPodiums";
import { getT } from "@/lib/i18n/get18n";

export default async function PodiumsPage({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;

  const { t } = await getT();

  const { error: podiumError, data: podiumResults } =
    await getPodiums(competitionId);

  if (podiumError) {
    return <Text>{t("errors.next_frontend.load_error.podiums")}</Text>;
  }

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title asChild>
          <Text textStyle="s3">{t("competitions.nav.menu.podiums")}</Text>
        </Card.Title>
        <CompetitionPodiums
          competitionId={competitionId}
          podiums={podiumResults}
          t={t}
        />
      </Card.Body>
    </Card.Root>
  );
}
