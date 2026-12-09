"use client";

import { Box } from "@chakra-ui/react";
import useStickyTop from "@/lib/hooks/useStickyTop";

export default function StickyProfileColumn({
  children,
}: {
  children: React.ReactNode;
}) {
  const { ref, top } = useStickyTop<HTMLDivElement>(16);

  return (
    <Box ref={ref} position={{ base: "static", lg: "sticky" }} top={top}>
      {children}
    </Box>
  );
}
