import { createConsumer } from "@rails/actioncable";

// Creating a consumer doesn't connect yet, the first subscription does
export const liveCable = createConsumer(process.env.NEXT_PUBLIC_WEBSOCKET_URL);

export function anycableConnection(competitionId: string, roundId: string) {
  return {
    // This is anycables pubsub mode that doesn't require a rpc server
    channel: "$pubsub",
    stream_name: `results_${competitionId}_${roundId}`,
  };
}
