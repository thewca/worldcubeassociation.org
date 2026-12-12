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
  Stack,
  Grid,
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

const commonControlStyle = {
  p: 0,
  justifyContent: "center",
  alignItems: "center",
};

export function SingleEventSelector({
  title,
  eventList = WCA_EVENT_IDS,
  selectedEvent,
  onEventClick,
  disabled,
  eventButtonsCompact = false,
}: SingleEventSelectorProps) {
  const { t } = useT();
  const lgSize = eventButtonsCompact ? "16" : "14";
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
      orientation="horizontal"
      align="center"
      value={selectedEvent}
      onClick={selectEvent}
      w="full"
    >
      {title && <RadioCard.Label>{title}</RadioCard.Label>}
      <Grid
        gap="2"
        justifyContent="space-evenly"
        templateColumns={{
          base: "repeat(auto-fill, {sizes.8})",
          lg: `repeat(auto-fill, {sizes.${lgSize}})`,
        }}
        w="full"
      >
        {eventList.map((eventId) => {
          const currentEventSelected = selectedEvent === eventId;
          return (
            <RadioCard.Item
              key={eventId}
              colorPalette="green"
              disabled={disabled}
              borderColor={
                currentEventSelected ? "green" : "colorPalette.black"
              }
              borderStyle={currentEventSelected ? undefined : "dashed"}
              opacity={currentEventSelected ? 1 : 0.5}
              value={eventId}
              maxW={{ base: "8", lg: eventButtonsCompact ? "16" : "14" }}
              aspectRatio="1"
            >
              <RadioCard.ItemHiddenInput />
              <RadioCard.ItemControl {...commonControlStyle}>
                <LabelledEventIcon
                  fontSize="3xl"
                  eventId={eventId}
                  p={{ base: 1, lg: eventButtonsCompact ? 1 : 0 }}
                  fullWidth
                  t={t}
                />
              </RadioCard.ItemControl>
            </RadioCard.Item>
          );
        })}
      </Grid>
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
  showEventCountText?: boolean;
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
  showEventCountText = false,
}: MultiEventSelectorProps) {
  const { t } = useT();

  return (
    <>
      <CheckboxGroup disabled={disabled}>
        <Grid
          gap="2"
          justifyContent="space-evenly"
          templateColumns="repeat(auto-fill, {sizes.12})"
        >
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
                w="12"
                flex="none"
                aspectRatio="1"
                cursor={isDisabled ? "not-allowed" : "pointer"}
              >
                <CheckboxCard.HiddenInput />
                <CheckboxCard.Control
                  {...commonControlStyle}
                  alignItems="stretch"
                >
                  <CheckboxCard.Content
                    justifyContent="center"
                    alignItems="center"
                  >
                    <EventIcon
                      eventId={eventId}
                      fontSize="3xl"
                      t={t}
                      color={currentEventDisabled ? "#FFBBBB" : undefined}
                      disabledLabel={
                        currentEventDisabled ? disabledText(eventId) : undefined
                      }
                      p={{ base: 1, lg: 0 }}
                      fullWidth
                    />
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
        </Grid>
      </CheckboxGroup>
      {showEventCountText &&
        t("registrations.number_events_selected", {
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
  showEventCountText = false,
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
        showEventCountText={showEventCountText}
      />
    </Fieldset.Root>
  );
}
