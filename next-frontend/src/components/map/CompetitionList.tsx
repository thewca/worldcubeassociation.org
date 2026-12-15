import type { FlyoutCompetition } from "@/components/competitions/FlyoutDrawer";
import CompetitionPopupStack from "./CompetitionPopupStack";
import CompetitionSummary from "./CompetitionSummary";

interface CompetitionListProps {
  competitions: FlyoutCompetition[];
}

export default function CompetitionList({
  competitions,
}: CompetitionListProps) {
  return (
    <CompetitionPopupStack>
      {competitions.map((competition) => (
        <CompetitionSummary key={competition.id} competition={competition} />
      ))}
    </CompetitionPopupStack>
  );
}
