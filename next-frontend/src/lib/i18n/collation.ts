const collators = new Map<string, Intl.Collator>();

export function getCollator(locale: string): Intl.Collator {
  const cached = collators.get(locale);
  if (cached) return cached;

  // "accent" ignores case but still tells accented letters apart.
  const collator = new Intl.Collator(locale, { sensitivity: "accent" });
  collators.set(locale, collator);
  return collator;
}
