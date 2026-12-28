export type SearchParams = Record<string, string | string[] | undefined>;

export function toURLSearchParams(searchParams: SearchParams) {
  const entries = Object.entries(searchParams).flatMap(([key, value]) => {
    const values = typeof value === "string" ? [value] : (value ?? []);
    return values.map((item) => [key, item]);
  });

  return new URLSearchParams(entries);
}
