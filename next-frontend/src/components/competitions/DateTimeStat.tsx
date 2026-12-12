import { Stat } from "@chakra-ui/react";
import type { ReactNode } from "react";
import LocalDateTime from "@/components/LocalDateTime";

export default function DateTimeStat({
  icon,
  isoDateTime,
  children,
}: {
  icon: ReactNode;
  isoDateTime: string | null;
  children: ReactNode;
}) {
  return (
    <Stat.Root variant="competition">
      <Stat.Label>
        {icon}
        {children}
      </Stat.Label>
      <Stat.ValueText>
        {isoDateTime && <LocalDateTime isoDateTime={isoDateTime} />}
      </Stat.ValueText>
    </Stat.Root>
  );
}
