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
  useRecipe,
} from "@chakra-ui/react";
import { useT } from "@/lib/i18n/useI18n";
import { Tooltip } from "@/components/ui/tooltip";
import EventIcon, { LabelledEventIcon } from "@/components/EventIcon";
import type { MouseEvent, ReactNode } from "react";

interface SingleEventSelectorProps {
  title: string;
  eventList?: string[];
  selectedEvent: string;
  onEventClick: (eventId: string) => void;
  disabled?: boolean;
}

const commonControlStyle = {
  p: 0,
  justifyContent: "center",
  alignItems: "center",
};

function EventGrid({ children }: { children: ReactNode }) {
  const recipe = useRecipe({ key: "eventGrid" });
  return <Grid css={recipe()}>{children}</Grid>;
}

export function SingleEventSelector({
  title,
  eventList = WCA_EVENT_IDS,
  selectedEvent,
  onEventClick,
  disabled,
}: SingleEventSelectorProps) {
  const { t } = useT();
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
      orientation="horizontal"
      align="center"
      value={selectedEvent}
      onClick={selectEvent}
      w="full"
    >
      {title && <RadioCard.Label>{title}</RadioCard.Label>}
      <EventGrid>
        {eventList.map((eventId) => {
          const currentEventSelected = selectedEvent === eventId;
          return (
            <RadioCard.Item
              key={eventId}
              colorPalette="green"
              bg="bg"
              disabled={disabled}
              _disabled={{ layerStyle: "disabled" }}
              borderColor={currentEventSelected ? "colorPalette.solid" : "fg"}
              borderStyle={currentEventSelected ? undefined : "dashed"}
              opacity={currentEventSelected ? 1 : 0.5}
              value={eventId}
              w="full"
              aspectRatio="1"
            >
              <RadioCard.ItemHiddenInput />
              <RadioCard.ItemControl {...commonControlStyle}>
                <LabelledEventIcon
                  fontSize="2xl"
                  eventId={eventId}
                  p={{ base: 1, lg: 0 }}
                  fullWidth
                  t={t}
                />
              </RadioCard.ItemControl>
            </RadioCard.Item>
          );
        })}
      </EventGrid>
    </RadioCard.Root>
  );
}

interface MultiEventSelectorProps {
  eventList?: string[];
  selectedEvents: string[];
  onEventClick: (eventId: string) => void;
  disabled?: boolean;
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
  maxEvents = Infinity,
  eventsDisabled = [],
  disabledText = () => "",
  showEventCountText = false,
}: MultiEventSelectorProps) {
  const { t } = useT();

  return (
    <>
      <CheckboxGroup disabled={disabled}>
        <EventGrid>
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
                bg="bg"
                _checked={{ bg: "colorPalette.subtle" }}
                align="center"
                disabled={isDisabled}
                _disabled={{ layerStyle: "disabled" }}
                borderColor={currentEventSelected ? "colorPalette.solid" : "fg"}
                borderStyle={currentEventSelected ? undefined : "dashed"}
                opacity={currentEventSelected ? 1 : 0.5}
                checked={currentEventSelected}
                onCheckedChange={() => onEventClick(eventId)}
                w="full"
                aspectRatio="1"
              >
                <CheckboxCard.HiddenInput />
                <CheckboxCard.Control
                  {...commonControlStyle}
                  alignItems="stretch"
                >
                  <CheckboxCard.HiddenInput />
                  <CheckboxCard.Control
                    {...commonControlStyle}
                    alignItems="stretch"
                  >
                    <EventIcon
                      eventId={eventId}
                      fontSize="2xl"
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
                  </CheckboxCard.Control>
                </CheckboxCard.Control>
              </CheckboxCard.Root>
            );
          })}
        </EventGrid>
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
  maxEvents = Infinity,
  eventsDisabled = [],
  disabledText = () => "",
  showEventCountText = false,
}: FormEventSelectorProps) {
  const { t } = useT();
  const selectableEventCount = eventList.filter(
    (eventId) => !eventsDisabled.includes(eventId),
  ).length;
  const exceedsEventLimit = selectableEventCount > maxEvents;

  return (
    <Fieldset.Root>
      <Fieldset.Legend textStyle="label" asChild>
        <Stack
          align="baseline"
          direction={showBreakBeforeButtons ? "column" : "row"}
        >
          {title}
          <ButtonGroup size={{ base: "xs", lg: "sm" }}>
            {onAllClick !== undefined && (
              <Tooltip
                disabled={!exceedsEventLimit}
                content={t(
                  "competitions.registration_v2.register.event_limit",
                  {
                    max_events: maxEvents,
                  },
                )}
              >
                <Button
                  disabled={
                    disabled || selectableEventCount === 0 || exceedsEventLimit
                  }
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
        maxEvents={maxEvents}
        eventsDisabled={eventsDisabled}
        disabledText={disabledText}
        showEventCountText={showEventCountText}
      />
    </Fieldset.Root>
  );
}
