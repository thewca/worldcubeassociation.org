"use client";

import { createListCollection, Portal, Select, Text } from "@chakra-ui/react";
import EventIcon from "@/components/EventIcon";
import { useT } from "@/lib/i18n/useI18n";

interface EventDropdownProps {
  selectedEvents: string[];
  title?: string;
  hideFrom?: Select.RootProps["hideFrom"];
  eventList: string[];
  onEventsChange: (eventIds: string[]) => void;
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
  clearable,
  multiple = false,
  placeholder,
  disabled,
  disabledEventIds = [],
  atLimit,
  disabledText,
}: EventDropdownProps) {
  const { t } = useT();
  const events = eventList.map((eventId) => {
    const eventDisabled = disabledEventIds.includes(eventId);
    return {
      value: eventId,
      disabled: eventDisabled || (atLimit && !selectedEvents.includes(eventId)),
      disabledText: eventDisabled ? disabledText?.(eventId) : undefined,
      label: t(`events.${eventId}`),
    };
  });
  const collection = createListCollection({ items: events });

  return (
    <Select.Root
      hideFrom={hideFrom}
      multiple={multiple}
      disabled={disabled}
      lazyMount
      collection={collection}
      value={selectedEvents}
      onValueChange={({ value }) => onEventsChange(value)}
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
