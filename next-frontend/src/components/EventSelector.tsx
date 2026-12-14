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
          return (
            <RadioCard.Item
              key={eventId}
              colorPalette="green"
              bg="bg"
              disabled={disabled}
              _disabled={{ layerStyle: "disabled" }}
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
  clearable?: boolean;
  showSelectAll?: boolean;
  selectedEvents: string[];
  onEventsChange: (eventIds: string[]) => void;
  placeholder?: string;
  maxEvents?: number;
  disabledEventIds?: string[];
  disabledText?: (eventId: string) => string;
}

function MultiEventGridSelector({
  eventList = WCA_EVENT_IDS,
  selectedEvents,
  onEventsChange,
  disabled,
  disabledEventIds = [],
  atLimit,
  disabledText,
}: MultiEventSelectorProps & { atLimit: boolean }) {
  const { t } = useT();

  return (
    <CheckboxGroup
      hideBelow={MOBILE_BREAKPOINT}
      disabled={disabled}
      value={selectedEvents}
      onValueChange={onEventsChange}
    >
      <EventGrid>
        {eventList.map((eventId) => {
          const eventDisabled = disabledEventIds.includes(eventId);

          return (
            <CheckboxCard.Root
              key={eventId}
              variant="surface"
              colorPalette="green"
              bg="bg"
              _checked={{ bg: "colorPalette.subtle" }}
              align="center"
              disabled={
                disabled ||
                eventDisabled ||
                (atLimit && !selectedEvents.includes(eventId))
              }
              _disabled={{ layerStyle: "disabled" }}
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
                    color={eventDisabled ? "#FFBBBB" : undefined}
                    disabledLabel={
                      eventDisabled ? disabledText?.(eventId) : undefined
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
  );
}

type EventSelectorProps = MergeExclusive<
  SingleEventSelectorProps & { multiple?: false },
  MultiEventSelectorProps & { multiple: true }
>;

function getSelectAllEventIds({
  multiple,
  showSelectAll = true,
  eventList = WCA_EVENT_IDS,
  disabledEventIds = [],
  maxEvents = Infinity,
}: EventSelectorProps) {
  if (!multiple || !showSelectAll) return [];

  const enabledEventIds = eventList.filter(
    (id) => !disabledEventIds.includes(id),
  );
  return enabledEventIds.length <= maxEvents ? enabledEventIds : [];
}

export function EventSelector(props: EventSelectorProps) {
  const { t } = useT();
  const {
    title,
    clearable,
    multiple,
    eventList = WCA_EVENT_IDS,
    disabled,
    disabledEventIds = [],
    maxEvents = Infinity,
    disabledText,
  } = props;
  const selectedEvents =
    props.selectedEvents ??
    (props.selectedEvent === null ? [] : [props.selectedEvent]);

  const onEventsChange = (eventIds: string[]) => {
    if (multiple) {
      props.onEventsChange(eventIds);
    } else if (eventIds.length > 0) {
      props.onEventChange(eventIds[0]);
    } else if (clearable) {
      props.onEventChange(null);
    }
  };

  const selectAllEventIds = getSelectAllEventIds(props);
  const atLimit = selectedEvents.length >= maxEvents;

  return (
    <>
      <EventDropdown
        hideFrom={MOBILE_BREAKPOINT}
        title={title}
        multiple={multiple}
        placeholder={
          multiple
            ? (props.placeholder ?? t("competitions.index.select_hint"))
            : t("competitions.index.all_events")
        }
        clearable={clearable ?? multiple}
        onSelectAll={
          selectAllEventIds.length > 0
            ? () => onEventsChange(selectAllEventIds)
            : undefined
        }
        eventList={eventList}
        selectedEvents={selectedEvents}
        onEventsChange={onEventsChange}
        disabled={disabled}
        disabledEventIds={disabledEventIds}
        atLimit={atLimit}
        disabledText={disabledText}
      />
      {multiple ? (
        <MultiEventGridSelector
          eventList={eventList}
          selectedEvents={props.selectedEvents}
          onEventsChange={props.onEventsChange}
          disabled={disabled}
          disabledEventIds={disabledEventIds}
          atLimit={atLimit}
          disabledText={disabledText}
        />
      ) : (
        <SingleEventGridSelector {...props} />
      )}
    </>
  );
}

type FormEventSelectorProps = EventSelectorProps & {
  showBreakBeforeButtons?: boolean;
};

export function FormEventSelector({
  title,
  showBreakBeforeButtons = true,
  ...props
}: FormEventSelectorProps) {
  const { t } = useT();
  const { multiple, disabled, maxEvents = Infinity } = props;
  const clearable = props.clearable ?? multiple;
  const selectAllEventIds = getSelectAllEventIds(props);
  const canSelectAll = selectAllEventIds.length > 0;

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
            {multiple && props.showSelectAll !== false && (
              <Tooltip
                disabled={canSelectAll || !Number.isFinite(maxEvents)}
                content={t(
                  "competitions.registration_v2.register.event_limit",
                  {
                    max_events: maxEvents,
                  },
                )}
              >
                <Button
                  disabled={disabled || !canSelectAll}
                  onClick={() => props.onEventsChange(selectAllEventIds)}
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
      <EventSelector {...props} />
    </Fieldset.Root>
  );
}
