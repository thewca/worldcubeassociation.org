import { useEffect, useRef, useState } from "react";

// Computes the `top` offset for a `position: sticky` element.
// When the element fits on screen, it sticks `gapPx` below the top of the viewport.
// When it is taller than the viewport, the offset goes negative, so the element
//   scrolls along with the page until its bottom edge is visible, and only then sticks.
export default function useStickyTop<T extends HTMLElement>(gapPx: number) {
  const ref = useRef<T>(null);
  const [top, setTop] = useState(gapPx);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const updateTop = () =>
      setTop(
        Math.min(gapPx, window.innerHeight - element.offsetHeight - gapPx),
      );

    updateTop();

    const resizeObserver = new ResizeObserver(updateTop);
    resizeObserver.observe(element);
    window.addEventListener("resize", updateTop);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateTop);
    };
  }, [gapPx]);

  return { ref, top: `${top}px` };
}
