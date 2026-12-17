import type { ReactNode } from "react";
import {
  Box,
  Circle,
  Collapsible,
  Float,
  HStack,
  IconButton,
  Text,
} from "@chakra-ui/react";
import { LuFilter } from "react-icons/lu";
import { useT } from "@/lib/i18n/useI18n";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { getMediumDateString } from "@/lib/wca/dates";

type ResultsFilterPanelProps = {
  timestamp?: string;
  tabs: ReactNode;
  hasActiveFilters: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
};

export default function ResultsFilterPanel({
  timestamp,
  tabs,
  hasActiveFilters,
  defaultOpen,
  children,
}: ResultsFilterPanelProps) {
  const { t } = useT();
  const lng = useLocale();

  return (
    <>
      {timestamp && (
        <Text textStyle={{ base: "xs", md: "body" }} color="fg.muted">
          {t("results.last_updated_html", {
            timestamp: getMediumDateString(timestamp, lng),
          })}
        </Text>
      )}
      <Collapsible.Root
        width="full"
        mb={2}
        overflowPadding
        lazyMount
        defaultOpen={defaultOpen}
      >
        <HStack justify="space-between" borderBottom="sm" borderColor="border">
          {tabs}
          <FilterToggle hasActiveFilters={hasActiveFilters} />
        </HStack>
        <Collapsible.Content>
          <Box py={3}>{children}</Box>
        </Collapsible.Content>
      </Collapsible.Root>
    </>
  );
}

function FilterToggle({ hasActiveFilters }: { hasActiveFilters: boolean }) {
  const { t } = useT();

  return (
    <Collapsible.Trigger asChild>
      <IconButton
        aria-label={t("common.filter")}
        aria-description={
          hasActiveFilters ? t("results.filters_applied") : undefined
        }
        variant="ghost"
        colorPalette={hasActiveFilters ? "blue" : undefined}
        size="sm"
      >
        <Box as="span" position="relative" display="inline-flex">
          <LuFilter />
          {hasActiveFilters && (
            <Float placement="top-end" pointerEvents="none">
              <Circle
                as="span"
                size="1.5"
                bg="colorPalette.solid"
                outline="{borders.md}"
                outlineColor="bg"
                aria-hidden="true"
              />
            </Float>
          )}
        </Box>
      </IconButton>
    </Collapsible.Trigger>
  );
}
