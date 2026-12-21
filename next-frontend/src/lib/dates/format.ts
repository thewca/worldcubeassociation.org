import { DateTime, Interval } from "luxon";

// Competition dates are ISO calendar dates. Parse at UTC midnight without
// consulting the current time, so Next.js can prerender them.
export function parseCompetitionDate(date: string) {
  return DateTime.fromMillis(Date.parse(date), { zone: "utc" });
}

export function formatDateRange(
  fromDate: string,
  toDate: string,
  locale: string,
  options = {},
) {
  return Interval.fromDateTimes(
    parseCompetitionDate(fromDate),
    parseCompetitionDate(toDate),
  ).toLocaleString(
    { month: "short", day: "2-digit", year: "numeric" },
    { ...options, locale },
  );
}
