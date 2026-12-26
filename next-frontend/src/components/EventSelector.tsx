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
import EventDropdown from "@/components/EventDropdown";
import type { MergeExclusive } from "@/lib/types/objects";
import type { MouseEvent, ReactNode } from "react";

const MOBILE_BREAKPOINT = "md";

interface CommonEventSelectorProps {
  title?: string;
  eventList?: string[];
  disabled?: boolean;
}

type SingleEventSelectorProps = CommonEventSelectorProps & {
  selectedEvent: string | null;
} & (
    | { clearable?: false; onEventChange: (eventId: string) => void }
    | { clearable: true; onEventChange: (eventId: string | null) => void }
  );

const commonControlStyle = {
  p: 0,
  justifyContent: "center",
  alignItems: "center",
};

function EventGrid({ children }: { children: ReactNode }) {
  const recipe = useRecipe({ key: "eventGrid" });
  return <Grid css={recipe()}>{children}</Grid>;
}

function SingleEventGridSelector({
  title,
  eventList = WCA_EVENT_IDS,
  selectedEvent,
  onEventChange,
  disabled,
}: SingleEventSelectorProps) {
  const { t } = useT();

  const selectEvent = ({ target }: MouseEvent<HTMLDivElement>) => {
    if (!(target instanceof HTMLInputElement)) return;
    onEventChange(target.value);
  };

  return (
    <RadioCard.Root
      hideBelow={MOBILE_BREAKPOINT}
      disabled={disabled}
      orientation="horizontal"
      align="center"
      value={selectedEvent ?? ""}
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

interface MultiEventSelectorProps extends CommonEventSelectorProps {
  placeholder?: string;
  clearable?: boolean;
  selectedEvents: string[];
  onEventsChange: (eventIds: string[]) => void;
  maxEvents?: number;
  disabledEventIds?: string[];
  disabledText?: (eventId: string) => string;
  showEventCountText?: boolean;
}

function MultiEventGridSelector({
  eventList = WCA_EVENT_IDS,
  selectedEvents,
  onEventsChange,
  disabled = false,
  maxEvents = Infinity,
  disabledEventIds = [],
  disabledText = () => "",
  showEventCountText = false,
}: MultiEventSelectorProps) {
  const { t } = useT();

  return (
    <>
      <CheckboxGroup
        hideBelow={MOBILE_BREAKPOINT}
        disabled={disabled}
        value={selectedEvents}
        onValueChange={onEventsChange}
      >
        <EventGrid>
          {eventList.map((eventId) => {
            const currentEventSelected = selectedEvents.includes(eventId);
            const currentEventDisabled = disabledEventIds.includes(eventId);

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
                value={eventId}
                w="full"
                aspectRatio="1"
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
                  </CheckboxCard.Content>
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

type EventSelectorProps = MergeExclusive<
  SingleEventSelectorProps & { multiple?: false },
  MultiEventSelectorProps & { multiple: true }
>;

export function EventSelector({
  onSelectAll,
  ...props
}: EventSelectorProps & { onSelectAll?: () => void }) {
  const { t } = useT();
  const selectedEvents =
    props.selectedEvents ?? (props.selectedEvent ? [props.selectedEvent] : []);

  const onEventsChange = (eventIds: string[]) => {
    if (props.multiple) {
      props.onEventsChange(eventIds);
    } else if (eventIds.length > 0) {
      props.onEventChange(eventIds[0]);
    } else if (props.clearable) {
      props.onEventChange(null);
    }
  };

  return (
    <>
      <EventDropdown
        hideFrom={MOBILE_BREAKPOINT}
        title={props.title}
        eventList={props.eventList ?? WCA_EVENT_IDS}
        multiple={props.multiple}
        placeholder={
          props.multiple
            ? (props.placeholder ?? t("competitions.index.select_hint"))
            : t("competitions.index.all_events")
        }
        selectedEvents={selectedEvents}
        onEventsChange={onEventsChange}
        onSelectAll={props.multiple ? onSelectAll : undefined}
        clearable={props.clearable ?? props.multiple}
        disabled={props.disabled}
        disabledEventIds={props.disabledEventIds}
        disabledText={props.disabledText}
        atLimit={selectedEvents.length >= (props.maxEvents ?? Infinity)}
      />
      {props.multiple ? (
        <MultiEventGridSelector {...props} />
      ) : (
        <SingleEventGridSelector {...props} />
      )}
    </>
  );
}

type FormEventSelectorProps = EventSelectorProps & {
  showSelectAll?: boolean;
  showBreakBeforeButtons?: boolean;
};

export function FormEventSelector({
  title,
  showSelectAll = true,
  showBreakBeforeButtons = true,
  ...props
}: FormEventSelectorProps) {
  const { t } = useT();
  const {
    multiple,
    eventList = WCA_EVENT_IDS,
    disabled,
    maxEvents = Infinity,
    disabledEventIds = [],
  } = props;
  const clearable = props.clearable ?? multiple;
  const selectableEventIds = eventList.filter(
    (id) => !disabledEventIds.includes(id),
  );
  const exceedsEventLimit = selectableEventIds.length > maxEvents;
  const canSelectAll = selectableEventIds.length > 0 && !exceedsEventLimit;
  const onSelectAll =
    multiple && showSelectAll
      ? () => props.onEventsChange(selectableEventIds)
      : undefined;

  const onClearClick = () => {
    if (multiple) {
      props.onEventsChange([]);
    } else if (props.clearable) {
      props.onEventChange(null);
    }
  };

  return (
    <Fieldset.Root minW="0" spaceY="0" gap="4">
      <Fieldset.Legend textStyle="label" asChild>
        <Stack
          align="baseline"
          direction={showBreakBeforeButtons ? "column" : "row"}
        >
          {title}
          <ButtonGroup
            hideBelow={MOBILE_BREAKPOINT}
            size={{ base: "xs", lg: "sm" }}
          >
            {onSelectAll && (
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
                  disabled={disabled || !canSelectAll}
                  onClick={onSelectAll}
                  colorPalette="blue"
                >
                  {t("competitions.index.all_events")}
                </Button>
              </Tooltip>
            )}
            {clearable && (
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
      <EventSelector
        {...props}
        onSelectAll={canSelectAll ? onSelectAll : undefined}
      />
    </Fieldset.Root>
  );
}
