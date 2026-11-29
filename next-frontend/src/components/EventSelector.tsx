"use client";

import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import {
  Button,
  ButtonGroup,
  CheckboxCard,
  CheckboxGroup,
  Fieldset,
  RadioCard,
  VisuallyHidden,
  Wrap,
  Stack,
} from "@chakra-ui/react";
import { useT } from "@/lib/i18n/useI18n";
import { Tooltip } from "@/components/ui/tooltip";
import EventIcon, { LabelledEventIcon } from "@/components/EventIcon";
import { MouseEvent } from "react";

interface SingleEventSelectorProps {
  title: string;
  eventList?: string[];
  selectedEvent: string;
  onEventClick: (eventId: string) => void;
  disabled?: boolean;
  eventButtonsCompact?: boolean;
}

export function SingleEventSelector({
  title,
  eventList = WCA_EVENT_IDS,
  selectedEvent,
  onEventClick,
  disabled,
  eventButtonsCompact = false,
}: SingleEventSelectorProps) {
  const selectEvent = (e: MouseEvent<HTMLDivElement>) => {
    const { target } = e;

    const isInputClicked = target instanceof HTMLInputElement;

    if (isInputClicked) {
      onEventClick(target.value);
    }
  };

  return (
    <RadioCard.Root
      disabled={disabled}
      size={eventButtonsCompact ? "sm" : undefined}
      orientation="vertical"
      align="center"
      value={selectedEvent}
      onClick={selectEvent}
    >
      {title && <RadioCard.Label>{title}</RadioCard.Label>}
      <Wrap justify="center">
        {eventList.map((eventId) => {
          return (
            <RadioCard.Item
              key={eventId}
              colorPalette="green"
              disabled={disabled}
              value={eventId}
              maxW="16"
            >
              <RadioCard.ItemHiddenInput />
              <RadioCard.ItemControl>
                <LabelledEventIcon fontSize="2xl" eventId={eventId} />
              </RadioCard.ItemControl>
            </RadioCard.Item>
          );
        })}
      </Wrap>
    </RadioCard.Root>
  );
}

interface MultiEventSelectorProps {
  eventList?: string[];
  selectedEvents: string[];
  onEventClick: (eventId: string) => void;
  disabled?: boolean;
  eventButtonsCompact?: boolean;
  maxEvents?: number;
  eventsDisabled?: string[];
  disabledText?: (eventId: string) => string;
}

export function MultiEventSelector({
  eventList = WCA_EVENT_IDS,
  selectedEvents,
  onEventClick = () => {},
  disabled = false,
  eventButtonsCompact = false,
  maxEvents = Infinity,
  eventsDisabled = [],
  disabledText = () => "",
}: MultiEventSelectorProps) {
  const { t } = useT();

  return (
    <>
      <CheckboxGroup disabled={disabled} flexDirection="row" flexWrap="wrap">
        {eventList.map((eventId) => {
          const currentEventSelected = selectedEvents.includes(eventId);
          const currentEventDisabled = eventsDisabled.includes(eventId);

          const isDisabled =
            disabled ||
            (!currentEventSelected && selectedEvents.length >= maxEvents) ||
            currentEventDisabled;

          return (
            <CheckboxCard.Root
              key={eventId}
              variant="surface"
              colorPalette="green"
              align="center"
              disabled={isDisabled}
              size={eventButtonsCompact ? "sm" : undefined}
              borderColor={
                currentEventSelected ? "green" : "colorPalette.black"
              }
              borderStyle={currentEventSelected ? undefined : "dashed"}
              opacity={currentEventSelected ? 1 : 0.5}
              checked={currentEventSelected}
              onCheckedChange={() => onEventClick(eventId)}
              maxW="16"
              cursor={isDisabled ? "not-allowed" : "pointer"}
            >
              <CheckboxCard.HiddenInput />
              <CheckboxCard.Control>
                <CheckboxCard.Content>
                  <Tooltip
                    content={
                      currentEventDisabled
                        ? disabledText(eventId)
                        : t(`events.${eventId}`)
                    }
                    openDelay={200}
                  >
                    <EventIcon
                      eventId={eventId}
                      fontSize="2xl"
                      color={currentEventDisabled ? "#FFBBBB" : undefined}
                    />
                  </Tooltip>
                  <VisuallyHidden>
                    <CheckboxCard.Label>
                      {t(`events.${eventId}`)}
                    </CheckboxCard.Label>
                  </VisuallyHidden>
                </CheckboxCard.Content>
              </CheckboxCard.Control>
            </CheckboxCard.Root>
          );
        })}
      </CheckboxGroup>
      {t("registrations.number_events_selected", {
        count: selectedEvents.length,
      })}
    </>
  );
}

interface FormEventSelectorProps extends MultiEventSelectorProps {
  title: string;
  onAllClick?: () => void;
  onClearClick?: () => void;
  showBreakBeforeButtons?: boolean;
}

export function FormEventSelector({
  title,
  eventList = WCA_EVENT_IDS,
  selectedEvents,
  onEventClick = () => {},
  onAllClick = undefined,
  onClearClick = undefined,
  disabled = false,
  showBreakBeforeButtons = true,
  eventButtonsCompact = false,
  maxEvents = Infinity,
  eventsDisabled = [],
  disabledText = () => "",
}: FormEventSelectorProps) {
  const { t } = useT();

  return (
    <Fieldset.Root>
      <Fieldset.Legend textStyle="label" asChild>
        <Stack
          align="baseline"
          direction={showBreakBeforeButtons ? "column" : "row"}
        >
          {title}
          <ButtonGroup size="sm">
            {onAllClick !== undefined && (
              <Tooltip
                disabled={!Number.isFinite(maxEvents)}
                content={t(
                  "competitions.registration_v2.register.event_limit",
                  {
                    max_events: maxEvents,
                  },
                )}
              >
                <Button
                  disabled={disabled || eventList.length >= maxEvents}
                  onClick={onAllClick}
                  colorPalette="blue"
                >
                  {t("competitions.index.all_events")}
                </Button>
              </Tooltip>
            )}
            {onClearClick !== undefined && (
              <Button
                disabled={disabled}
                onClick={onClearClick}
                colorPalette="blue"
                variant="outline"
              >
                {t("competitions.index.clear")}
              </Button>
            )}
          </ButtonGroup>
        </Stack>
      </Fieldset.Legend>
      <MultiEventSelector
        eventList={eventList}
        selectedEvents={selectedEvents}
        onEventClick={onEventClick}
        disabled={disabled}
        eventButtonsCompact={eventButtonsCompact}
        maxEvents={maxEvents}
        eventsDisabled={eventsDisabled}
        disabledText={disabledText}
      />
    </Fieldset.Root>
  );
}
