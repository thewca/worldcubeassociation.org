import { Format } from "@/lib/wca/data/formats";
import { SKIPPED_VALUE } from "@/lib/wca/wcif/attempts";

// DNF and DNS are negative, but they rank behind every successful attempt.
const rankingValue = (attemptResult: number) =>
  attemptResult > 0 ? attemptResult : Number.POSITIVE_INFINITY;

// Subtracting would give NaN for two DNFs (Infinity - Infinity), which breaks the sort.
const compareRanking = (a: number, b: number) => {
  const [rankA, rankB] = [rankingValue(a), rankingValue(b)];
  if (rankA === rankB) return 0;
  return rankA < rankB ? -1 : 1;
};

// The attempts a format drops before computing the average, such as the best and worst of an
//   Average of 5. Nothing is dropped until every attempt of the format has been entered.
export const trimmedAttemptIndexes = (
  attemptResults: number[],
  format: Pick<
    Format,
    "expected_solve_count" | "trim_fastest_n" | "trim_slowest_n"
  >,
): Set<number> => {
  const enteredCount = attemptResults.filter((a) => a !== SKIPPED_VALUE).length;

  if (enteredCount !== format.expected_solve_count) {
    return new Set();
  }

  const indexesFastestFirst = attemptResults
    .map((attemptResult, index) => ({ attemptResult, index }))
    .toSorted((a, b) => compareRanking(a.attemptResult, b.attemptResult))
    .map(({ index }) => index);

  return new Set([
    ...indexesFastestFirst.slice(0, format.trim_fastest_n),
    ...indexesFastestFirst.slice(
      indexesFastestFirst.length - format.trim_slowest_n,
    ),
  ]);
};
