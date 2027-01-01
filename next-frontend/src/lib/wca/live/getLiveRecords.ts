import { serverClient } from "@/lib/wca/wcaAPI";

import { cacheLife } from "next/cache";

export async function getLiveRecords() {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v1/competitions/live/records");
}
