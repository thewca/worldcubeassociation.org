import { Box, Heading, HStack, Status, Text } from "@chakra-ui/react";
import { dateRange, hasPassedEndOfDay } from "@/lib/wca/dates";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import type { FlyoutCompetition } from "@/components/competitions/FlyoutDrawer";

interface CompetitionSummaryProps {
  competition: FlyoutCompetition;
}

export default function CompetitionSummary({
  competition,
}: CompetitionSummaryProps) {
  const lng = useLocale();

  const isOver = hasPassedEndOfDay(competition.end_date);

  return (
    <HStack gap="2" alignItems="baseline">
      <Status.Root colorPalette={isOver ? "blue" : "red"}>
        <Status.Indicator />
      </Status.Root>
      <Box>
        <Heading textStyle="headerLink">{competition.name}</Heading>
        <Text>
          {`${dateRange(competition.start_date, competition.end_date, lng)} - ${competition.city}`}
        </Text>
      </Box>
    </HStack>
  );
}
