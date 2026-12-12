"use client";

import { useState } from "react";
import { DateTime } from "luxon";
import DoubleCheck from "./DoubleCheck";
import { useLiveResults } from "@/providers/LiveResultProvider";
import { LiveResultAdminProvider } from "@/providers/LiveResultAdminProvider";

export default function RoundDoubleCheck({
  competitionId,
}: {
  competitionId: string;
}) {
  const { liveResultsByRegistrationId } = useLiveResults();

  // Entering a result changes this order, so it's frozen to not jump around while paging
  const [sortedResults] = useState(() =>
    Object.values(liveResultsByRegistrationId)
      .flat()
      .toSorted(
        (a, b) =>
          DateTime.fromISO(b.last_attempt_entered_at).toMillis() -
          DateTime.fromISO(a.last_attempt_entered_at).toMillis(),
      ),
  );

  return (
    <LiveResultAdminProvider
      competitionId={competitionId}
      initialRegistrationId={sortedResults[0].registration_id}
      clearOnSubmit={false}
    >
      <DoubleCheck results={sortedResults} />
    </LiveResultAdminProvider>
  );
}
