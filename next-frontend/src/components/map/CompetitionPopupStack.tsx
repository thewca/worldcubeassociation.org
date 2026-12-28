import { Stack, StackSeparator } from "@chakra-ui/react";
import { LightMode } from "@/components/ui/color-mode";
import type { ReactNode } from "react";

interface CompetitionPopupStackProps {
  children: ReactNode;
}

// The maplibre popup is always white, so its content has to stay in light mode:
//   otherwise dark-mode text and hover backgrounds become unreadable.
export default function CompetitionPopupStack({
  children,
}: CompetitionPopupStackProps) {
  return (
    <LightMode>
      <Stack
        separator={<StackSeparator />}
        gap="1"
        maxW="xs"
        maxH="xs"
        overflowY="auto"
      >
        {children}
      </Stack>
    </LightMode>
  );
}
