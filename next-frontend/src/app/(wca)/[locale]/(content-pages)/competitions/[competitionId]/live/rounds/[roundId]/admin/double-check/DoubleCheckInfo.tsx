"use client";

import {
  CloseButton,
  Dialog,
  IconButton,
  Portal,
  Text,
} from "@chakra-ui/react";
import { LuInfo } from "react-icons/lu";
import { useT } from "@/lib/i18n/useI18n";

export default function DoubleCheckInfo() {
  const { t } = useT();

  return (
    <Dialog.Root placement="center" lazyMount>
      <Dialog.Trigger asChild>
        <IconButton variant="outline" size="sm">
          <LuInfo />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>
                {t("competitions.live.admin.double_check")}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Text>
                {t("competitions.live.admin.double_check_description")}
              </Text>
            </Dialog.Body>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
