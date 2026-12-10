"use client";

import { Button, HStack, Link, Text } from "@chakra-ui/react";
import RoundLink from "@/components/live/RoundLink";
import { route } from "nextjs-routes";
import ActionButtons from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/admin/ActionButtons";
import { useT } from "@/lib/i18n/useI18n";
import { components } from "@/types/openapi";
import { getRoundName } from "@/lib/wca/live/getRoundName";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";

export default function RoundActions({
  competitionId,
  round,
}: {
  competitionId: string;
  round: components["schemas"]["LiveRoundAdmin"];
}) {
  const { t } = useT();
  const { rounds } = useAllRoundsInfo();
  const { state } = round;

  const isOpen = ["open", "locked"].includes(state);

  const roundName = getRoundName(round.id, t, rounds);

  return (
    <HStack justify="space-between">
      <Button
        asChild
        variant="subtle"
        flex="1"
        justifyContent="flex-start"
        textAlign="start"
        disabled={["ready", "pending", "blocked"].includes(state)}
      >
        {isOpen ? (
          <Link asChild>
            <RoundLink
              roundId={round.id}
              href={route({
                pathname:
                  "/competitions/[competitionId]/live/rounds/[roundId]/admin",
                query: {
                  competitionId,
                  roundId: round.id,
                },
              })}
            >
              {roundName}{" "}
              {round.state == "open" &&
                `(${t("competitions.live.admin.competitors_entered", {
                  competitors_live_results_entered: round.completed_competitors,
                  total_competitors: round.total_competitors,
                })})`}
              {round.state == "locked" &&
                `(${t("competitions.live.admin.round_locked", {
                  total_competitors: round.total_competitors,
                })})`}
            </RoundLink>
          </Link>
        ) : (
          <Text>{roundName}</Text>
        )}
      </Button>
      <ActionButtons
        state={state}
        roundId={round.id}
        competitionId={competitionId}
        hasResultsEntered={
          round.state === "open" && round.completed_competitors > 0
        }
        blockedCompetitorCount={
          round.state === "blocked" ? round.competitor_count_needed : undefined
        }
      />
    </HStack>
  );
}
