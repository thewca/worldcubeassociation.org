import {
  Button,
  CloseButton,
  DataList,
  Dialog,
  Heading,
  VStack,
} from "@chakra-ui/react";
import React from "react";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { WithRecordTag } from "@/components/results/TableCells";
import { LiveResult } from "@/types/live";
import { Stat } from "@/lib/live/statColumnsForFormat";
import { TFunction } from "i18next";
import { useAllRoundsInfo } from "@/providers/RoundInfoProvider";
import { getRoundName } from "@/lib/wca/live/getRoundName";

export default function LiveResultsMobileModal({
  title,
  onClose,
  results,
  eventId,
  stats,
  t,
  children,
}: {
  title?: React.ReactNode;
  onClose: () => void;
  results: LiveResult[];
  eventId: string;
  stats: Stat[];
  t: TFunction;
  children?: React.ReactNode;
}) {
  const { rounds } = useAllRoundsInfo();

  const onOpenChange = ({ open }: { open: boolean }) => {
    if (!open) onClose();
  };

  return (
    <Dialog.Root
      open={title !== undefined}
      onOpenChange={onOpenChange}
      placement="center"
    >
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content>
          <Dialog.CloseTrigger />
          <Dialog.Header>
            <Dialog.Title>{title}</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            {title !== undefined && (
              <VStack align="stretch" gap="4">
                {children && (
                  <DataList.Root orientation="vertical">
                    {children}
                  </DataList.Root>
                )}
                {results.map((r) => (
                  <VStack key={r.round_wcif_id} align="stretch">
                    {results.length > 1 && (
                      <Heading size="md">
                        {getRoundName(r.round_wcif_id, t, rounds)}
                      </Heading>
                    )}
                    <DataList.Root orientation="vertical">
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
                    </DataList.Root>
                  </VStack>
                ))}
              </VStack>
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
