import { useEffect, useEffectEvent, useState } from "react";
import _ from "lodash";
import type { PartialExcept } from "@/lib/types/objects";
import { LiveCompetitor, LiveResult } from "@/types/live";
import { anycableConnection } from "@/lib/websocket/anycable";
import { useLiveCable } from "@/providers/LiveCableProvider";

export const CONNECTION_STATE_INITIALIZED = 1;
export const CONNECTION_STATE_CONNECTED = 2;
export const CONNECTION_STATE_DISCONNECTED = 0;

export type ConnectionState =
  | typeof CONNECTION_STATE_INITIALIZED
  | typeof CONNECTION_STATE_CONNECTED
  | typeof CONNECTION_STATE_DISCONNECTED;

export const CONNECTION_COLORS = {
  [CONNECTION_STATE_INITIALIZED]: "yellow",
  [CONNECTION_STATE_CONNECTED]: "green",
  [CONNECTION_STATE_DISCONNECTED]: "red",
};

export const CONNECTION_TRANSLATION_KEYS = {
  [CONNECTION_STATE_INITIALIZED]: "initialized",
  [CONNECTION_STATE_CONNECTED]: "connected",
  [CONNECTION_STATE_DISCONNECTED]: "disconnected",
};

// Move this to something like https://www.asyncapi.com
export type CompressedLiveResult = {
  ad: boolean;
  adq: boolean;
  a: number;
  b: number;
  art: string;
  srt: string;
  r: number;
  la: {
    v: number;
    an: number;
  }[];
  at: string;
  // Forecast stats (only present on incomplete `updated` results).
  bpa?: number;
  wpa?: number;
  pra?: number;
};

type CompressedLiveResultWithUser = CompressedLiveResult & {
  user: LiveCompetitor;
};

export type DiffedLiveResult = PartialExcept<LiveResult, "registration_id">;
export type CompressedDiffedLiveResults = PartialExcept<
  CompressedLiveResult,
  "r"
>;

export type DiffProtocolResponse = {
  updated?: CompressedDiffedLiveResults[];
  deleted?: number[];
  created?: CompressedLiveResultWithUser[];
  before_hash: string;
  after_hash: string;
  wcif_id: string;
};

export default function useResultsSubscriptions(
  roundIds: string[],
  competitionId: string,
  onReceived: (roundId: string, data: DiffProtocolResponse) => void,
  onConnected: (roundId: string, isReconnect: boolean) => void,
) {
  const cable = useLiveCable();

  const [connectionStates, setConnectionStates] = useState<
    Record<string, ConnectionState>
  >(() =>
    Object.fromEntries(
      roundIds.map((id) => [id, CONNECTION_STATE_INITIALIZED]),
    ),
  );

  const onReceivedEvent = useEffectEvent(onReceived);

  const changeConnectionState = useEffectEvent(
    (roundId: string, newState: ConnectionState) => {
      if (newState === CONNECTION_STATE_CONNECTED) {
        onConnected(
          roundId,
          connectionStates[roundId] === CONNECTION_STATE_DISCONNECTED,
        );
      }
      setConnectionStates((prev) => ({ ...prev, [roundId]: newState }));
    },
  );

  useEffect(() => {
    const subscriptions = roundIds.map((roundId) =>
      cable.subscriptions.create(anycableConnection(competitionId, roundId), {
        received: (data: DiffProtocolResponse) =>
          onReceivedEvent(roundId, data),
        initialized: () =>
          changeConnectionState(roundId, CONNECTION_STATE_INITIALIZED),
        connected: () =>
          changeConnectionState(roundId, CONNECTION_STATE_CONNECTED),
        disconnected: () =>
          changeConnectionState(roundId, CONNECTION_STATE_DISCONNECTED),
      }),
    );

    return () => subscriptions.forEach((s) => s.unsubscribe());
  }, [cable, competitionId, roundIds]);

  // Aggregate: worst state wins
  const values = Object.values(connectionStates);
  return _.min(values)!;
}
