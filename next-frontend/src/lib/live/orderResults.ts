import { Format } from "@/lib/wca/data/formats";
import { statColumnsForFormat } from "@/lib/live/statColumnsForFormat";
import { LiveResult } from "@/types/live";
import { SKIPPED_VALUE } from "@/lib/wca/wcif/attempts";

// Lower tiers rank first; results only compete with others in the same tier.
const RANKING_TIERS = {
  validPrimary: 0,
  validSecondaryOnly: 1,
  noValidStat: 2,
  noAttempts: 3,
} as const;

export const orderResults = (
  results: LiveResult[],
  format: Format,
  forecastView = false,
  orderTied: (a: LiveResult, b: LiveResult) => number = (a, b) =>
    a.registration_id - b.registration_id,
) => {
  const stats = statColumnsForFormat(format);

  const rankBy = stats[0].field;
  // Only an average/mean is tie-broken by single (Regulation 9f14). In "Best
  // of X" the mean is shown but never affects ranking (Regulations 9b3b, 9b6b),
  // mirroring Format#secondary_rank_by_column on the backend.
  const secondaryRankBy = rankBy === "average" ? stats[1]?.field : undefined;

  // In forecast view an incomplete average is stood in for by the
  // server-computed projected average (like wca-live's resultsForView).
  const statValue = (result: LiveResult, field: typeof rankBy) => {
    if (forecastView && field === "average" && result.average === 0) {
      const projected =
        "forecast_statistics" in result
          ? result.forecast_statistics?.projected_average
          : undefined;
      return projected ?? result.average;
    }
    return result[field];
  };

  const isValidStat = (result: LiveResult, field: typeof rankBy) =>
    statValue(result, field) > SKIPPED_VALUE;

  // An incomplete FMC mean (average=0, best=39) must rank above a DNF mean
  // (average=-1, best=40): once the primary stat is invalid, only the secondary
  // one counts. Rows without any attempt go last so they never sit between DNFs.
  const rankingTier = (result: LiveResult) => {
    if (isValidStat(result, rankBy)) return RANKING_TIERS.validPrimary;
    if (secondaryRankBy && isValidStat(result, secondaryRankBy))
      return RANKING_TIERS.validSecondaryOnly;
    if (result.best !== SKIPPED_VALUE) return RANKING_TIERS.noValidStat;
    return RANKING_TIERS.noAttempts;
  };

  const compareWithinTier = (a: LiveResult, b: LiveResult) => {
    const tier = rankingTier(a);

    if (tier === RANKING_TIERS.validPrimary) {
      const primaryDiff = statValue(a, rankBy) - statValue(b, rankBy);
      if (primaryDiff !== 0 || !secondaryRankBy) return primaryDiff;

      const aHasValidSecondary = isValidStat(a, secondaryRankBy);
      const bHasValidSecondary = isValidStat(b, secondaryRankBy);
      if (aHasValidSecondary !== bHasValidSecondary) {
        return aHasValidSecondary ? -1 : 1;
      }
      if (!aHasValidSecondary) return 0;
      return statValue(a, secondaryRankBy) - statValue(b, secondaryRankBy);
    }

    if (tier === RANKING_TIERS.validSecondaryOnly && secondaryRankBy) {
      return statValue(a, secondaryRankBy) - statValue(b, secondaryRankBy);
    }

    return 0;
  };

  const orderedResults = results.toSorted(
    (a, b) =>
      rankingTier(a) - rankingTier(b) ||
      compareWithinTier(a, b) ||
      orderTied(a, b),
  );

  return orderedResults.reduce<(LiveResult & { global_pos: number })[]>(
    (acc, result, index) => {
      if (index === 0) {
        return [...acc, { ...result, global_pos: 1 }];
      }

      const prev = acc[index - 1];

      const isTied =
        rankingTier(result) === rankingTier(prev) &&
        compareWithinTier(result, prev) === 0;

      return [
        ...acc,
        { ...result, global_pos: isTied ? prev.global_pos : index + 1 },
      ];
    },
    [],
  );
};
