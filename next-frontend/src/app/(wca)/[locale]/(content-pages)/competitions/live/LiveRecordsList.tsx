import {
  Box,
  HStack,
  LinkOverlay,
  List,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";
import { TFunction } from "i18next";
import { Trans } from "react-i18next/TransWithoutContext";
import LiveRecordLink from "./LiveRecordLink";
import CountryMap from "@/components/CountryMap";
import EventName from "@/components/EventName";
import { RecordTag } from "@/components/results/TableCells";
import WcaFlag from "@/components/WcaFlag";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { components } from "@/types/openapi";

export default function LiveRecordsList({
  records,
  t,
}: {
  records: components["schemas"]["LiveRecord"][];
  t: TFunction;
}) {
  return (
    <List.Root variant="plain" maxH="sm" overflowY="auto">
      {records.map((record) => (
        <List.Item
          key={record.id}
          position="relative"
          alignItems={{ base: "start", lg: "center" }}
          gap="2"
          padding="2"
          _odd={{ bg: "bg.muted" }}
        >
          <Box width="8" flexShrink="0">
            <RecordTag recordTag={record.record_tag} />
          </Box>
          <Stack
            direction={{ base: "column", lg: "row" }}
            align={{ base: "start", lg: "center" }}
            justify="space-between"
            gap={{ base: "0.5", lg: "4" }}
            flex="1"
            minW="0"
          >
            <VStack align="start" gap="0.5">
              <LinkOverlay asChild focusVisibleRing="inside">
                <LiveRecordLink record={record}>
                  <Trans
                    t={t}
                    i18nKey={`competitions.live.overview.record_summary.${record.record_type}`}
                    values={{
                      result: formatAttemptResult(
                        record.value,
                        record.event_id,
                      ),
                    }}
                    components={{
                      event: <EventName eventId={record.event_id} t={t} />,
                      b: <b />,
                    }}
                  />
                </LiveRecordLink>
              </LinkOverlay>
              <HStack gap="2">
                <WcaFlag
                  code={record.country_iso2}
                  size="sm"
                  flexShrink="0"
                  aria-hidden
                />
                <Box>
                  {record.name}{" "}
                  <CountryMap
                    as="span"
                    code={record.country_iso2}
                    t={t}
                    color="fg.muted"
                  />
                </Box>
              </HStack>
            </VStack>
            <Text color="fg.muted">{record.competition_name}</Text>
          </Stack>
        </List.Item>
      ))}
    </List.Root>
  );
}
