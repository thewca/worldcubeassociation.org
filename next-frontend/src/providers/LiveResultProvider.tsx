"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";
import { Text } from "@chakra-ui/react";
import {
  LiveAttempt,
  LiveCompetitor,
  LiveResult,
  LiveRound,
  PendingLiveResult,
} from "@/types/live";
import useAPI from "@/lib/wca/useAPI";
import {
  LIVE_ROUND_STALE_TIME,
  liveRoundQueryOptions,
} from "@/lib/wca/live/liveRoundQueryOptions";
import useResultsSubscriptions, {
  ConnectionState,
  DiffedLiveResult,
  DiffProtocolResponse,
} from "@/lib/hooks/useResultsSubscription";
import { applyDiffToLiveResults } from "@/lib/live/applyDiffToLiveResults";
import {
  type QueryObserverResult,
  useQueries,
  useQueryClient,
} from "@tanstack/react-query";
import { DateTime } from "luxon";
import _ from "lodash";
import {
  decompressFullResult,
  decompressPartialResult,
} from "@/lib/live/decompressDiff";
import { countCompletedResults } from "@/lib/live/countCompletedResults";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";
import { useT } from "@/lib/i18n/useI18n";
import Loading from "@/components/ui/loading";

export type LiveResultsByRegistrationId = Record<string, LiveResult[]>;
interface LiveResultContextType {
  liveResultsByRegistrationId: LiveResultsByRegistrationId;
  addPendingLiveResult: (
    liveResult: PendingLiveResult,
    roundWcifId: string,
  ) => void;
  pendingLiveResults: PendingLiveResult[];
  addPendingQuitCompetitor: (registrationId: number) => void;
  pendingQuitCompetitors: Set<number>;
  connectionState: ConnectionState;
  competitors: Map<number, LiveCompetitor>;
}

const LiveResultContext = createContext<LiveResultContextType | undefined>(
  undefined,
);

const compareAttempts = (
  attemptsA: LiveAttempt[],
  attemptsB: LiveAttempt[],
) => {
  const sortedA = attemptsA.toSorted(
    (a, b) => a.attempt_number - b.attempt_number,
  );
  const sortedB = attemptsB.toSorted(
    (a, b) => a.attempt_number - b.attempt_number,
  );

  return (
    sortedA.length === sortedB.length &&
    sortedA.every(
      (a, i) =>
        a.value === sortedB[i].value &&
        a.attempt_number === sortedB[i].attempt_number,
    )
  );
};

export function LiveResultProvider({
  roundIds,
  competitionId,
  requiresFreshResults = false,
  children,
}: {
  roundIds: string[];
  competitionId: string;
  // Scoretakers must not edit on top of outdated cached results
  requiresFreshResults?: boolean;
  children: ReactNode;
}) {
  const { t } = useT();

  const [pendingResults, updatePendingResults] = useState<PendingLiveResult[]>(
    [],
  );
  const [pendingQuitCompetitors, updatePendingQuitCompetitors] = useState<
    Set<number>
  >(new Set());

  const api = useAPI();
  const queryClient = useQueryClient();
  const { setCompletedCount, setTotalCompetitors } = useAllRoundsInfo();

  const roundQueryOptions = useCallback(
    (roundId: string) => liveRoundQueryOptions(api, competitionId, roundId),
    [api, competitionId],
  );

  const [mountedAt] = useState(() => DateTime.now().toMillis());
  const isAwaitingResults = ({
    dataUpdatedAt,
  }: Pick<QueryObserverResult, "dataUpdatedAt">) =>
    requiresFreshResults ? dataUpdatedAt < mountedAt : dataUpdatedAt === 0;

  const {
    liveResultsByRegistrationId,
    stateHashesByRoundId,
    competitors,
    isLoading,
    isError,
    refetchRound,
  } = useQueries({
    queries: roundIds.map((roundId) => ({
      ...roundQueryOptions(roundId),
      refetchOnMount: requiresFreshResults ? ("always" as const) : true,
      staleTime: LIVE_ROUND_STALE_TIME,
    })),
    combine: (queryResults) => {
      const liveRounds = queryResults.flatMap((r) => r.data ?? []);

      return {
        liveResultsByRegistrationId: _.groupBy(
          liveRounds.flatMap((r) => r.results),
          "registration_id",
        ),
        stateHashesByRoundId: Object.fromEntries(
          liveRounds.map((r) => [r.id, r.state_hash]),
        ),
        competitors: new Map(
          liveRounds.flatMap((r) => r.competitors.map((c) => [c.id, c])),
        ),
        isLoading: queryResults.some(isAwaitingResults),
        isError: queryResults.some((r) => isAwaitingResults(r) && r.isError),
        refetchRound: async (roundId: string) =>
          queryResults[roundIds.indexOf(roundId)].refetch(),
      };
    },
  });

  const diffPendingResults = useCallback(
    <T extends DiffedLiveResult>(
      incomingResults: T[],
      comparisonFn: (pending: PendingLiveResult, incoming: T) => boolean,
    ) => {
      updatePendingResults((prevPendingResults) =>
        prevPendingResults.filter(
          (pr) =>
            !incomingResults.some(
              (ir) =>
                ir.registration_id === pr.registration_id &&
                comparisonFn(pr, ir),
            ),
        ),
      );
    },
    [],
  );

  const onReceived = (roundId: string, diff: DiffProtocolResponse) => {
    const {
      updated = [],
      created = [],
      deleted = [],
      before_hash,
      after_hash,
    } = diff;

    if (before_hash !== stateHashesByRoundId[roundId]) {
      refetchRound(roundId).then((res) => {
        if (!res.isSuccess) {
          return;
        }

        const newData = res.data;
        const newResults = newData.results;
        const newCompetitors = newData.competitors;

        setCompletedCount(roundId, newData.completed_competitors);
        setTotalCompetitors(roundId, newCompetitors.length);

        // We just made a full refetch. Only keep those results as "pending"
        //   which are NOT contained exactly in the refetched round.
        // In other words, if we find a competitor with the updated attempts
        //   in the refetched round, then their result is not pending anymore.
        diffPendingResults(newResults, (pr, ir) =>
          compareAttempts(pr.attempts, ir.attempts),
        );

        updatePendingQuitCompetitors((currentlyQuitCompetitors) =>
          // Only keep pending quit markers if they are _still_ in the refetched round
          //   (ie the "quit" has not been executed yet)
          currentlyQuitCompetitors.intersection(
            new Set(newCompetitors.map((r) => r.id)),
          ),
        );
      });
    } else {
      const decompressedUpdated = updated.map(decompressPartialResult);
      const decompressedCreated = created.map(decompressFullResult);

      const deletedSet = new Set(deleted);
      const roundQuery = roundQueryOptions(roundId);

      queryClient.setQueryData(
        roundQuery.queryKey,
        (oldData: LiveRound): LiveRound => ({
          ...oldData,
          results: applyDiffToLiveResults({
            previousResults: oldData.results,
            updated: decompressedUpdated,
            created: decompressedCreated,
            deleted,
            roundWcifId: roundId,
          }),
          state_hash: after_hash,
          competitors: [
            ...oldData.competitors,
            ...created.map((c) => c.user),
          ].filter((c) => !deletedSet.has(c.id)),
        }),
      );

      const newRound = queryClient.getQueryData<LiveRound>(roundQuery.queryKey);
      if (newRound) {
        setCompletedCount(roundId, countCompletedResults(newRound));
        setTotalCompetitors(roundId, newRound.results.length);
      }

      diffPendingResults(decompressedUpdated, (pr, ir) => {
        // The incoming values are diffs, meaning (type-wise)
        //   they might not actually contain attempts. For example when only advancing is updated
        return (
          ir.attempts !== undefined && compareAttempts(pr.attempts, ir.attempts)
        );
      });

      updatePendingQuitCompetitors((currentlyQuitCompetitors) =>
        // If a competitor is listed as "deleted", then consider that our pending quit was executed by the backend
        currentlyQuitCompetitors.difference(new Set(deleted)),
      );
    }
  };

  const addPendingLiveResult = useCallback(
    (liveResult: PendingLiveResult, roundWcifId: string) => {
      updatePendingResults((pending) => [
        ...pending,
        ...applyDiffToLiveResults({
          previousResults:
            liveResultsByRegistrationId[liveResult.registration_id],
          updated: [liveResult],
          roundWcifId: roundWcifId,
        }),
      ]);
    },
    [liveResultsByRegistrationId],
  );

  const addPendingQuitCompetitor = useCallback((registrationId: number) => {
    updatePendingQuitCompetitors((currentlyQuitCompetitors) =>
      currentlyQuitCompetitors.add(registrationId),
    );
  }, []);

  const refetchAndClearPending = (roundId: string) => {
    refetchRound(roundId).then((res) => {
      if (!res.isSuccess) {
        return;
      }
      diffPendingResults(res.data.results, (pr, ir) =>
        compareAttempts(pr.attempts, ir.attempts),
      );
    });
  };

  const onConnected = (roundId: string, isReconnect: boolean) => {
    const { queryKey } = roundQueryOptions(roundId);
    const query = queryClient.getQueryCache().find({ queryKey });
    const isFetching = query?.state.fetchStatus === "fetching";
    const hasRecentResults =
      !requiresFreshResults && !query?.isStaleByTime(LIVE_ROUND_STALE_TIME);

    // Diffs sent before we subscribed are lost, so older results are suspect
    if (isReconnect || !(isFetching || hasRecentResults)) {
      refetchAndClearPending(roundId);
    }
  };

  const connectionState = useResultsSubscriptions(
    roundIds,
    competitionId,
    onReceived,
    onConnected,
  );

  if (isError) {
    return <Text>{t("errors.next_frontend.load_error.results")}</Text>;
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <LiveResultContext.Provider
      value={{
        liveResultsByRegistrationId,
        pendingLiveResults: pendingResults,
        addPendingLiveResult,
        pendingQuitCompetitors,
        addPendingQuitCompetitor,
        connectionState,
        competitors,
      }}
    >
      {children}
    </LiveResultContext.Provider>
  );
}

export function useLiveResults() {
  const context = useContext(LiveResultContext);
  if (context === undefined) {
    throw new Error("useLiveResults must be used within a LiveResultProvider");
  }
  return context;
}
