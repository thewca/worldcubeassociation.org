"use client";

import {
  Alert,
  Field,
  Fieldset,
  HStack,
  List,
  NumberInput,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { FormEventSelector } from "@/components/EventSelector";
import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import { COMMENT_CHARACTER_LIMIT } from "@/lib/wca/data/wca";
import { useT } from "@/lib/i18n/useI18n";
import { disabledEventIds } from "@/lib/wca/registrations/eventSelection";
import canEditRegistration from "@/lib/wca/registrations/canEditRegistration";
import {
  eventLimit,
  guestLimit,
} from "@/lib/wca/registrations/competingLimits";
import { qualificationToString } from "@/lib/wca/wcif/rounds";
import type { components } from "@/types/openapi";
import type { RegistrationForm } from "@/lib/wca/registrations/registrationForm";

type CompetitionInfo = components["schemas"]["V1CompetitionInfo"];
type CompetingStepParameters =
  components["schemas"]["CompetingStepConfig"]["parameters"];
type Registration = components["schemas"]["RegistrationDataV2"];

const toggleEvent = (eventId: string, selectedEventIds: string[]) => {
  if (selectedEventIds.includes(eventId)) {
    return selectedEventIds.filter((evt) => evt != eventId);
  }

  const addedEvent = [...selectedEventIds, eventId];
  return WCA_EVENT_IDS.filter((evt) => addedEvent.includes(evt));
};

export default function CompetingStep({
  competitionInfo,
  parameters,
  registration,
  form,
}: {
  competitionInfo: CompetitionInfo;
  parameters: CompetingStepParameters;
  registration: Registration | null;
  form: RegistrationForm;
}) {
  const { t } = useT();

  const maxEvents = eventLimit(parameters);

  const eventsDisabled = disabledEventIds(parameters);

  const maxGuests = guestLimit(parameters);

  const isEditingLocked =
    registration !== null &&
    !canEditRegistration(parameters, registration, competitionInfo);

  const warnings = [
    parameters.events_per_registration_limit &&
      t("competitions.registration_v2.register.event_limit", {
        max_events: parameters.events_per_registration_limit,
      }),
    competitionInfo.competition_series_ids.length > 0 &&
      t("competitions.competition_info.part_of_a_series"),
  ].filter((warning) => typeof warning === "string");

  const selectableEventIds = parameters.event_ids.filter(
    (eventId) => !eventsDisabled.includes(eventId),
  );

  const qualificationFor = (eventId: string) =>
    qualificationToString(t, parameters.qualification_wcif[eventId], eventId);

  return (
    <Fieldset.Root disabled={isEditingLocked}>
      {warnings.length > 0 && (
        <Alert.Root status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <List.Root>
              {warnings.map((warning) => (
                <List.Item key={warning}>{warning}</List.Item>
              ))}
            </List.Root>
          </Alert.Content>
        </Alert.Root>
      )}

      {isEditingLocked && (
        <Alert.Root status="info">
          <Alert.Indicator />
          <Alert.Title>
            {t("competitions.registration_v2.register.editing_disabled")}
          </Alert.Title>
        </Alert.Root>
      )}

      <form.Field
        name="eventIds"
        validators={{
          onChange: ({ value, fieldApi }) =>
            value.length == 0 && fieldApi.state.meta.isDirty
              ? t("registrations.errors.must_register")
              : undefined,
        }}
      >
        {(field) => (
          <Fieldset.Root invalid={!field.state.meta.isValid}>
            <FormEventSelector
              title={t("competitions.competition_form.events")}
              eventList={parameters.event_ids}
              selectedEvents={field.state.value}
              maxEvents={maxEvents}
              eventsDisabled={eventsDisabled}
              disabledText={qualificationFor}
              showEventCountText
              onEventClick={(eventId) =>
                field.handleChange((prevSelected) =>
                  toggleEvent(eventId, prevSelected),
                )
              }
              onAllClick={() => field.handleChange(selectableEventIds)}
              onClearClick={() => field.handleChange([])}
            />
            <Fieldset.ErrorText>
              {field.state.meta.errors.join(", ")}
            </Fieldset.ErrorText>
          </Fieldset.Root>
        )}
      </form.Field>

      {/* A required comment is derived from the value rather than validated on change, so that
            the competitor is told about it before they have typed anything. */}
      <form.Field name="comment">
        {(field) => {
          const commentRequired =
            parameters.force_comment_in_registration ?? false;
          const commentMissing =
            commentRequired && field.state.value.trim() === "";

          return (
            <Field.Root invalid={commentMissing} required={commentRequired}>
              <Field.Label width="full" asChild>
                <HStack justify="space-between">
                  <Text>
                    {t("competitions.registration_v2.register.comment")}
                    <Field.RequiredIndicator />
                  </Text>
                  <Text
                    fontStyle="italic"
                    color={
                      field.state.value.length >= COMMENT_CHARACTER_LIMIT
                        ? "fg.error"
                        : undefined
                    }
                  >
                    ({field.state.value.length}/{COMMENT_CHARACTER_LIMIT})
                  </Text>
                </HStack>
              </Field.Label>
              <Textarea
                autoresize
                maxLength={COMMENT_CHARACTER_LIMIT}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <Field.ErrorText>
                {t("registrations.errors.cannot_register_without_comment")}
              </Field.ErrorText>
            </Field.Root>
          );
        }}
      </form.Field>

      {parameters.guests_enabled && (
        <form.Field
          name="guests"
          validators={{
            onChange: ({ value }) =>
              value > maxGuests
                ? t("competitions.competition_info.guest_limit", {
                    count: maxGuests,
                  })
                : undefined,
          }}
        >
          {(field) => (
            <Field.Root invalid={!field.state.meta.isValid}>
              <Field.Label>
                {t("activerecord.attributes.registration.guests")}
              </Field.Label>
              <NumberInput.Root
                value={field.state.value.toString()}
                // Clearing the input leaves no number to parse, which means no guests.
                onValueChange={(e) =>
                  field.handleChange(
                    Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber,
                  )
                }
                min={0}
                max={maxGuests}
                allowOverflow={false}
                width="full"
              >
                <NumberInput.Input />
                <NumberInput.Control />
              </NumberInput.Root>
              <Field.ErrorText>
                {field.state.meta.errors.join(", ")}
              </Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>
      )}

      {registration === null && (
        <Alert.Root status="info">
          <Alert.Indicator />
          <Alert.Title>
            {t("competitions.registration_v2.register.disclaimer")}
          </Alert.Title>
        </Alert.Root>
      )}
    </Fieldset.Root>
  );
}
