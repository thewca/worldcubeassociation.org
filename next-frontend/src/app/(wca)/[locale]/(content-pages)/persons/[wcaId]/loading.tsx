import {
  Card,
  GridItem,
  HStack,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Table,
} from "@chakra-ui/react";
import _ from "lodash";
import { getT } from "@/lib/i18n/get18n";

const RECORD_COLUMN_WIDTHS = [6, 6, 6, 12, 12, 6, 6, 6];

export default async function PersonLoading() {
  const { t } = await getT();
  return (
    <SimpleGrid gap={8} columns={{ base: 1, xl: 24 }} paddingY={8} width="full">
      <GridItem colSpan={{ base: 1, xl: 7 }}>
        <Card.Root
          size="sm"
          display={{ base: "flex", mdToXl: "grid" }}
          gridTemplateColumns="auto minmax(0, 1fr)"
        >
          <Card.Header maxW={{ base: "none", mdToXl: "xs" }}>
            <Skeleton
              aspectRatio={1}
              width={{ base: "3xs", md: "xs" }}
              maxW="full"
              mx="auto"
            />
          </Card.Header>
          <Card.Body gridColumn="2">
            <Skeleton height="8" width="3/4" />
            <SkeletonText noOfLines={3} gap="4" />
          </Card.Body>
        </Card.Root>
      </GridItem>
      <GridItem colSpan={{ base: 1, xl: 17 }}>
        <Card.Root overflow="hidden">
          <Card.Header>
            <HStack justify="space-between">
              <Card.Title textStyle="s4">
                {t("persons.show.personal_records")}
              </Card.Title>
              <Skeleton boxSize="10" />
            </HStack>
          </Card.Header>
          <Card.Body paddingX={0} paddingBottom={0}>
            <Table.Root size="xs" striped aria-hidden="true">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader paddingStart={4}>
                    <HStack minH="1lh">
                      <Skeleton boxSize="4" />
                      <Skeleton height="2" width="10" />
                    </HStack>
                  </Table.ColumnHeader>
                  {RECORD_COLUMN_WIDTHS.map((width, column) => (
                    <Table.ColumnHeader key={column}>
                      <Skeleton height="2" width={width} />
                    </Table.ColumnHeader>
                  ))}
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {_.times(8, (row) => (
                  <Table.Row key={row}>
                    <Table.Cell paddingStart={4}>
                      <HStack>
                        <Skeleton boxSize="6" />
                        <Skeleton height="3" width="24" />
                      </HStack>
                    </Table.Cell>
                    {RECORD_COLUMN_WIDTHS.map((width, column) => (
                      <Table.Cell key={column}>
                        <Skeleton height="3" width={width} />
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Card.Body>
        </Card.Root>
      </GridItem>
    </SimpleGrid>
  );
}
