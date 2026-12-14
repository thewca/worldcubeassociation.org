"use client";

import {
  createListCollection,
  Portal,
  Select,
  Separator,
  Text,
} from "@chakra-ui/react";
import EventIcon from "@/components/EventIcon";
import { useT } from "@/lib/i18n/useI18n";

interface EventDropdownProps {
  selectedEvents: string[];
  title?: string;
  hideFrom?: Select.RootProps["hideFrom"];
  eventList: string[];
  onEventsChange: (eventIds: string[]) => void;
  onSelectAll?: () => void;
  clearable?: boolean;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  disabledEventIds?: string[];
  atLimit: boolean;
  disabledText?: (eventId: string) => string;
}

export default function EventDropdown({
  selectedEvents,
  title,
  hideFrom,
  eventList,
  onEventsChange,
  onSelectAll,
  clearable,
  multiple = false,
  placeholder,
  disabled,
  disabledEventIds = [],
  atLimit,
  disabledText,
}: EventDropdownProps) {
  const { t } = useT();
  const selectAll = {
    value: "select-all",
    label: t("competitions.index.select_all"),
  };
  const events = eventList.map((eventId) => {
    const eventDisabled = disabledEventIds.includes(eventId);
    return {
      value: eventId,
      disabled: eventDisabled || (atLimit && !selectedEvents.includes(eventId)),
      disabledText: eventDisabled ? disabledText?.(eventId) : undefined,
      label: t(`events.${eventId}`),
    };
  });
  const collection = createListCollection({
    items: onSelectAll ? [selectAll, ...events] : events,
  });

  const onValueChange = ({ value }: Select.ValueChangeDetails) => {
    if (value.includes(selectAll.value)) {
      onSelectAll?.();
    } else {
      onEventsChange(value);
    }
  };

  return (
    <Select.Root
      hideFrom={hideFrom}
      multiple={multiple}
      disabled={disabled}
      lazyMount
      collection={collection}
      value={selectedEvents}
      onValueChange={onValueChange}
      positioning={{ sameWidth: false }}
      minW="0"
    >
      <Select.HiddenSelect />
      <Select.Label srOnly={!title}>
        {title || t("competitions.index.event")}
      </Select.Label>
      <Select.Control>
        <Select.Trigger bg="bg">
          <Select.ValueText placeholder={placeholder} truncate />
        </Select.Trigger>
        <Select.IndicatorGroup>
          {clearable && (
            <Select.ClearTrigger aria-label={t("competitions.index.clear")} />
          )}
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>
      <Portal>
        <Select.Positioner hideFrom={hideFrom}>
          <Select.Content>
            {onSelectAll && (
              <>
                <Select.Item item={selectAll} fontWeight="semibold">
                  <Select.ItemText>{selectAll.label}</Select.ItemText>
                </Select.Item>
                <Separator />
              </>
            )}
            {events.map((event) => (
              <Select.Item item={event} key={event.value}>
                <EventIcon eventId={event.value} t={t} />
                <Select.ItemText>
                  {event.label}
                  {event.disabledText && (
                    <Text as="span" display="block" textStyle="2xs">
                      {event.disabledText}
                    </Text>
                  )}
                </Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Portal>
    </Select.Root>
  );
}
