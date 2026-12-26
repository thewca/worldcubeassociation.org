import { SimpleGrid, type SimpleGridProps, Stat } from "@chakra-ui/react";
import { DateTime } from "luxon";
import type { ReactNode } from "react";
import LocalDateTime from "@/components/LocalDateTime";

export function RegistrationGrid({
  columns = 1,
  children,
}: Pick<SimpleGridProps, "columns" | "children">) {
  return (
    <SimpleGrid
      columns={columns}
      gap="4"
      _container3xl={{
        gridTemplateColumns:
          "repeat(3, minmax(0, 1fr)) minmax({sizes.52}, 1fr)",
        mt: "1.5",
      }}
    >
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
      flexWrap="wrap"
      _containerSm={{ flexDirection: "column", justifyContent: "start" }}
    >
      <Stat.Label overflowWrap="anywhere">
        {icon}
        {label}
      </Stat.Label>
      <Stat.ValueText>{children}</Stat.ValueText>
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
      rowGap="0"
      columnGap="4"
      flexWrap="wrap"
      _containerSm={{ flexDirection: "row", justifyContent: "space-between" }}
      _container3xl={{
        flexDirection: "column",
        justifyContent: "start",
        rowGap: "1",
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
