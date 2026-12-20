const collators = new Map<string, Intl.Collator>();

export function getCollator(locale: string): Intl.Collator {
  const cached = collators.get(locale);
  if (cached) return cached;

  // Sorting should stay case-insensitive like the previous toLowerCase() calls, while still
  //   following the locale's alphabet and diacritic order instead of UTF-16 code units.
  const collator = new Intl.Collator(locale, { sensitivity: "accent" });
  collators.set(locale, collator);
  return collator;
}
