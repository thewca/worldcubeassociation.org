import { Table } from "@chakra-ui/react";

export function SpacerRow({
  height,
  columnCount,
}: {
  height: number;
  columnCount: number;
}) {
  if (height <= 0) return null;

  return (
    <Table.Row aria-hidden h={`${height}px`}>
      <Table.Cell p={0} colSpan={columnCount} />
    </Table.Row>
  );
}
