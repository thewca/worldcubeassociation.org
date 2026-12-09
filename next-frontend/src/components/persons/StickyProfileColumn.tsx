"use client";

import { Box } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";

const STICKY_GAP_PX = 16;

// Sticks to the top of the viewport when the content fits on screen.
// When it is taller than the viewport, it scrolls along with the page
// until its bottom edge is visible, and only then sticks.
export default function StickyProfileColumn({
  children,
}: {
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(STICKY_GAP_PX);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const updateTop = () =>
      setTop(
        Math.min(
          STICKY_GAP_PX,
          window.innerHeight - element.offsetHeight - STICKY_GAP_PX,
        ),
      );

    updateTop();

    const resizeObserver = new ResizeObserver(updateTop);
    resizeObserver.observe(element);
    window.addEventListener("resize", updateTop);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateTop);
    };
  }, []);

  return (
    <Box ref={ref} position={{ base: "static", lg: "sticky" }} style={{ top }}>
      {children}
    </Box>
  );
}
