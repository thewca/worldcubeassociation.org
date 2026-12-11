"use client";

import { useEffect, useRef, useState } from "react";
import { Box } from "@chakra-ui/react";

export default function StickyProfileColumn({
  children,
}: {
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const resizeObserver = new ResizeObserver(() =>
      setHeight(element.offsetHeight),
    );
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  // A card taller than the viewport gets a negative offset, so it scrolls along
  //   until its bottom is visible instead of cutting it off.
  const stickyTop = `min({spacing.4}, calc(100dvh - ${height}px - {spacing.4}))`;

  return (
    <Box
      ref={ref}
      position={{ base: "static", lg: "sticky" }}
      top={{ lg: stickyTop }}
    >
      {children}
    </Box>
  );
}
