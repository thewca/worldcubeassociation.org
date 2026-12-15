"use client";

import { Button } from "@chakra-ui/react";
import useAPI from "@/lib/wca/useAPI";
import { toaster } from "@/components/ui/toaster";
import { Tooltip } from "@/components/ui/tooltip";
import { LiveRoundState } from "@/types/live";
import { useT } from "@/lib/i18n/useI18n";
import { useConfirm } from "@/providers/ConfirmProvider";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";

export default function ActionButtons({
  state,
  roundId,
  competitionId,
  hasResultsEntered,
  blockedCompetitorCount,
}: {
  state: LiveRoundState;
  roundId: string;
  competitionId: string;
  hasResultsEntered: boolean;
  blockedCompetitorCount?: number;
}) {
  const api = useAPI();
  const { setRoundState } = useAllRoundsInfo();

  const { isPending: isPendingOpen, mutate: openRound } = api.useMutation(
    "put",
    "/v1/competitions/{competitionId}/live/rounds/{roundId}/open",
    {
      onSuccess: (data) => {
        toaster.create({
          description: "Round Opened",
          type: "success",
        });
        data.rounds.forEach((round) =>
          setRoundState(round.id, round.state, round),
        );
      },
      onError: (error) => {
        toaster.create({
          description:
            "status" in error ? error.status : "Round opening failed.",
          type: "error",
        });
      },
    },
  );

  const { isPending: isPendingClear, mutate: clearRound } = api.useMutation(
    "put",
    "/v1/competitions/{competitionId}/live/rounds/{roundId}/clear",
    {
      onSuccess: (data) => {
        toaster.create({
          description: "Round Cleared",
          type: "success",
        });
        setRoundState(roundId, data.state, {
          completed_competitors: 0,
        });
      },
      onError: () => {
        toaster.create({
          description: "Round clearing failed",
          type: "error",
        });
      },
    },
  );

  const { isPending: isPendingClose, mutate: closeRound } = api.useMutation(
    "delete",
    "/v1/competitions/{competitionId}/live/rounds/{roundId}/close",
    {
      onSuccess: (data) => {
        toaster.create({
          description: "Round Closed",
          type: "success",
        });
        data.rounds.forEach((round) =>
          setRoundState(round.id, round.state, round),
        );
      },
      onError: () => {
        toaster.create({
          description: "Round closing failed",
          type: "error",
        });
      },
    },
  );

  const { t } = useT();

  const confirm = useConfirm();

  if (state == "blocked") {
    return (
      <Tooltip
        showArrow
        content={t("competitions.live.admin.warnings.9m_violated", {
          competitor_count_needed: blockedCompetitorCount,
        })}
      >
        {/* span wrapper so the tooltip still opens over the disabled button */}
        <span>
          <Button variant="outline" size="sm" disabled>
            {t("competitions.live.admin.open")}
          </Button>
        </span>
      </Tooltip>
    );
  }

  if (state == "ready") {
    return (
      <Button
        variant="outline"
        size="sm"
        loading={isPendingOpen}
        onClick={() =>
          openRound({ params: { path: { roundId, competitionId } } })
        }
      >
        {t("competitions.live.admin.open")}
      </Button>
    );
  }

  if (state == "open") {
    if (!hasResultsEntered) {
      return (
        <Button
          variant="outline"
          size="sm"
          loading={isPendingClose}
          onClick={() =>
            confirm({ confirmButton: t("competitions.live.admin.close") }).then(
              () =>
                closeRound({ params: { path: { roundId, competitionId } } }),
            )
          }
        >
          {t("competitions.live.admin.close")}
        </Button>
      );
    }

    return (
      <Button
        variant="outline"
        size="sm"
        loading={isPendingClear}
        onClick={() =>
          confirm({ confirmButton: t("competitions.live.admin.clear") }).then(
            () => clearRound({ params: { path: { roundId, competitionId } } }),
          )
        }
      >
        {t("competitions.live.admin.clear")}
      </Button>
    );
  }

  return undefined;
}
