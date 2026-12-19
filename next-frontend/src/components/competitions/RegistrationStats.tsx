import { SimpleGrid, Stat } from "@chakra-ui/react";
import { DateTime } from "luxon";
import type { ReactNode } from "react";
import LocalDateTime from "@/components/LocalDateTime";

// The overview splits into two columns on desktop, so the card can get
// narrower as the viewport grows. Allow roughly 8rem per stat.
const wideCard = "@container (min-width: 24rem)";
const fourStatColumns = "@container (min-width: 32rem)";

export function RegistrationStats({
  showGuestEntryFee,
  children,
}: {
  showGuestEntryFee: boolean;
  children: ReactNode;
}) {
  const columns = showGuestEntryFee
    ? { base: 1, [wideCard]: 2, [fourStatColumns]: 4 }
    : { base: 1, [wideCard]: 3 };

  return (
    <SimpleGrid columns={columns} columnGap="4" rowGap="2">
      {children}
    </SimpleGrid>
  );
}

export function RegistrationStat({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <Stat.Root
      variant="competition"
      flexDirection="row"
      justifyContent="space-between"
      alignItems="center"
      flexWrap="wrap"
      overflowWrap="anywhere"
      css={{
        [wideCard]: {
          flexDirection: "column",
          alignItems: "start",
          justifyContent: "start",
        },
      }}
    >
      <Stat.Label>
        {icon}
        {label}
      </Stat.Label>
      <Stat.ValueText maxW="full">{children}</Stat.ValueText>
    </Stat.Root>
  );
}

export function RegistrationDate({
  isoDateTime,
  children,
}: {
  isoDateTime: string | null;
  children: ReactNode;
}) {
  if (!isoDateTime) return null;

  return (
    <Stat.Root
      variant="competition"
      pt="2.5"
      gap="0"
      css={{
        [wideCard]: {
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          columnGap: "4",
        },
      }}
    >
      <Stat.Label textWrap="balance">{children}</Stat.Label>
      <Stat.ValueText>
        <LocalDateTime
          isoDateTime={isoDateTime}
          format={{ ...DateTime.DATETIME_FULL, month: "short" }}
        />
      </Stat.ValueText>
    </Stat.Root>
  );
}
