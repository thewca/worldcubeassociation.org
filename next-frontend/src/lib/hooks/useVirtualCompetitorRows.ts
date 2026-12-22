import { useCallback, useState } from "react";
import {
  defaultRangeExtractor,
  type Range,
  useWindowVirtualizer,
} from "@tanstack/react-virtual";
import type { components } from "@/types/openapi";

type Competitor = Pick<components["schemas"]["RegistrationDataV2"], "user_id">;

const OVERSCAN = 20;

// Render one extra competitor row if needed to keep striping consistent
function stripedRangeExtractor(range: Range) {
  const indexes = defaultRangeExtractor(range);
  const first = indexes[0];

  return first > 0 && first % 2 === 0 ? [first - 1, ...indexes] : indexes;
}

export function useVirtualCompetitorRows<T extends Competitor>({
  competitors,
  estimatedRowHeight,
}: {
  competitors: T[];
  estimatedRowHeight: number;
}) {
  "use no memo";
  const [scrollMargin, setScrollMargin] = useState(0);

  const observeBody = useCallback((body: HTMLTableSectionElement | null) => {
    if (!body) return;
    const observer = new ResizeObserver(() => {
      setScrollMargin(body.getBoundingClientRect().top + window.scrollY);
    });
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  const getItemKey = useCallback(
    (index: number) => competitors[index].user_id,
    [competitors],
  );
  const virtualizer = useWindowVirtualizer({
    count: competitors.length,
    getItemKey,
    estimateSize: () => estimatedRowHeight,
    initialRect: { width: 0, height: estimatedRowHeight },
    scrollMargin,
    overscan: OVERSCAN,
    rangeExtractor: stripedRangeExtractor,
  });

  const items = virtualizer.getVirtualItems();
  const first = items.at(0);
  const last = items.at(-1);

  const rows = items.map(({ key, index }) => ({
    key,
    index,
    competitor: competitors[index],
  }));

  return {
    rows,
    measureElement: virtualizer.measureElement,
    observeBody,
    paddingTop: first ? first.start - scrollMargin : 0,
    paddingBottom: last
      ? virtualizer.getTotalSize() - (last.end - scrollMargin)
      : 0,
  };
}
