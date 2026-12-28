import { Button } from "@chakra-ui/react";
import type { FlyoutCompetition } from "@/components/competitions/FlyoutDrawer";
import CompetitionPopupStack from "./CompetitionPopupStack";
import CompetitionSummary from "./CompetitionSummary";

interface CompetitionPickerProps {
  competitions: FlyoutCompetition[];
  onSelect: (competition: FlyoutCompetition) => void;
}

export default function CompetitionPicker({
  competitions,
  onSelect,
}: CompetitionPickerProps) {
  return (
    <CompetitionPopupStack>
      {competitions.map((competition) => (
        <Button
          key={competition.id}
          variant="ghost"
          colorPalette="gray"
          height="auto"
          paddingY="1"
          justifyContent="start"
          textAlign="start"
          whiteSpace="normal"
          onClick={() => onSelect(competition)}
        >
          <CompetitionSummary competition={competition} />
        </Button>
      ))}
    </CompetitionPopupStack>
  );
}
