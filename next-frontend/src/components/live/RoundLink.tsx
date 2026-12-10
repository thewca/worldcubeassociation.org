"use client";

import { type ComponentProps, useState } from "react";
import NextLink from "next/link";
import { useParams } from "next/navigation";
import _ from "lodash";
import { useQueryClient } from "@tanstack/react-query";
import useAPI from "@/lib/wca/useAPI";
import { liveRoundQueryOptions } from "@/lib/wca/live/liveRoundQueryOptions";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";

export default function RoundLink({
  roundId,
  ...linkProps
}: Omit<ComponentProps<typeof NextLink>, "prefetch"> & { roundId: string }) {
  const { competitionId } = useParams<"/competitions/[competitionId]">();
  const { rounds } = useAllRoundsInfo();
  const api = useAPI();
  const queryClient = useQueryClient();

  const [isLikelyTarget, setIsLikelyTarget] = useState(false);

  const prefetchRound = () => {
    setIsLikelyTarget(true);

    const linkedRounds = rounds.find((r) => r.id === roundId)?.linkedRounds;

    _.union([roundId], linkedRounds).forEach((id) =>
      queryClient.prefetchQuery(liveRoundQueryOptions(api, competitionId, id)),
    );
  };

  return (
    <NextLink
      {...linkProps}
      prefetch={isLikelyTarget ? true : "auto"}
      onMouseEnter={prefetchRound}
      onTouchStart={prefetchRound}
    />
  );
}
