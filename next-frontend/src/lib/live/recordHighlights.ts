import { BaseLiveResult } from "@/types/live";
import { RecordTagBadge, recordTagBadge } from "@/lib/wca/recordTags";

// From the highest record to the lowest, by the badge label `recordTagBadge` gives.
const RECORD_BADGE_RANKING = ["WR", "CR", "NR", "PR"];

export type RecordHighlight = {
  tag: string;
  badge: RecordTagBadge;
  statistic: "single" | "average";
  value: number;
};

// The highest record comes first. When single and average hold the same kind of record, the
//   single comes first: it is listed first below, and `toSorted` keeps equal elements in order.
export const orderedRecordHighlights = (
  result: Pick<
    BaseLiveResult,
    "best" | "average" | "single_record_tag" | "average_record_tag"
  >,
): RecordHighlight[] => {
  const candidates = [
    {
      tag: result.single_record_tag,
      statistic: "single",
      value: result.best,
    },
    {
      tag: result.average_record_tag,
      statistic: "average",
      value: result.average,
    },
  ] as const;

  return candidates
    .flatMap(({ tag, statistic, value }) => {
      const badge = recordTagBadge(tag);
      return badge && tag ? [{ tag, badge, statistic, value }] : [];
    })
    .toSorted(
      (a, b) =>
        RECORD_BADGE_RANKING.indexOf(a.badge.label) -
        RECORD_BADGE_RANKING.indexOf(b.badge.label),
    );
};
