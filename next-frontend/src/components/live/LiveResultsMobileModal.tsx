import {
  Button,
  CloseButton,
  DataList,
  Dialog,
  HStack,
  Link,
  VStack,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { route } from "nextjs-routes";
import countries from "@/lib/wca/data/countries";
import React from "react";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { WithRecordTag } from "@/components/results/TableCells";
import { CompetitorWithResults } from "@/lib/live/mergeAndOrderResults";
import { Stat } from "@/lib/live/statColumnsForFormat";
import { TFunction } from "i18next";

export default function LiveResultsMobileModal({
  selectedRow,
  setSelectedRow,
  competitionId,
  eventId,
  stats,
  t,
}: {
  selectedRow?: CompetitorWithResults;
  setSelectedRow: (selectedRow?: CompetitorWithResults) => void;
  competitionId: string;
  eventId: string;
  stats: Stat[];
  t: TFunction;
}) {
  const onOpenChange = ({ open }: { open: boolean }) => {
    if (!open) setSelectedRow(undefined);
  };

  return (
    <Dialog.Root
      open={selectedRow !== undefined}
      onOpenChange={onOpenChange}
      placement="center"
    >
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content>
          <Dialog.CloseTrigger />
          <Dialog.Header>
            <Dialog.Title>{selectedRow?.name}</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            {selectedRow && (
              <DataList.Root orientation="vertical">
                <DataList.Item>
                  <DataList.ItemLabel>
                    {t("results.table_elements.name")}
                  </DataList.ItemLabel>
                  <DataList.ItemValue>
                    <VStack>
                      {selectedRow.name}
                      <Link asChild>
                        <NextLink
                          href={route({
                            pathname:
                              "/competitions/[competitionId]/live/competitors/[registrationId]",
                            query: {
                              competitionId,
                              registrationId: selectedRow.id.toString(),
                            },
                          })}
                        >
                          {t("competitions.live.results.all_results")}
                        </NextLink>
                      </Link>
                    </VStack>
                  </DataList.ItemValue>
                </DataList.Item>
                <DataList.Item>
                  <DataList.ItemLabel>{t("common.country")}</DataList.ItemLabel>
                  <DataList.ItemValue>
                    <HStack>
                      {countries.byIso2[selectedRow.country_iso2].name}
                    </HStack>
                  </DataList.ItemValue>
                </DataList.Item>
                {selectedRow.results.map((r) => (
                  <React.Fragment key={r.round_wcif_id}>
                    <DataList.Item>
                      <DataList.ItemLabel>
                        {t("competitions.live.results.attempts")}
                      </DataList.ItemLabel>
                      <DataList.ItemValue>
                        {r.attempts
                          .map((a) => formatAttemptResult(a.value, eventId))
                          .join(", ")}
                      </DataList.ItemValue>
                    </DataList.Item>
                    {stats.map((stat) => (
                      <DataList.Item key={stat.i18nKey}>
                        <DataList.ItemLabel>
                          {t(stat.i18nKey)}
                        </DataList.ItemLabel>
                        <DataList.ItemValue>
                          <WithRecordTag recordTag={r[stat.recordTagField]}>
                            {formatAttemptResult(r[stat.field], eventId)}
                          </WithRecordTag>
                        </DataList.ItemValue>
                      </DataList.Item>
                    ))}
                  </React.Fragment>
                ))}
              </DataList.Root>
            )}
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.ActionTrigger asChild>
              <Button variant="outline">{t("page.executives.close")}</Button>
            </Dialog.ActionTrigger>
          </Dialog.Footer>
          <Dialog.CloseTrigger asChild>
            <CloseButton size="sm" />
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
}
