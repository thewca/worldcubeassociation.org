"use client";

import {
  Button,
  Heading,
  HStack,
  IconButton,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LuPencil, LuSave, LuTrash2, LuUndo2 } from "react-icons/lu";
import {
  isStepComplete,
  isStepEditable,
  StepContent,
  stepsButtonAction,
  StepSummary,
  summarySteps,
} from "@/components/competitions/Registration/steps";
import { toaster } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/useI18n";
import useAPI from "@/lib/wca/useAPI";
import { registrationQueryKey } from "@/lib/wca/registrations/useRegistration";
import showRegistrationError from "@/lib/wca/registrations/showRegistrationError";
import type { RegistrationForm } from "@/lib/wca/registrations/registrationForm";
import { useConfirm } from "@/providers/ConfirmProvider";
import type { components } from "@/types/openapi";

type StepConfig = components["schemas"]["RegistrationConfig"];
type StepKey = StepConfig["key"];
type CompetitionInfo = components["schemas"]["V1CompetitionInfo"];
type Registration = components["schemas"]["RegistrationDataV2"];

// Registrations a competitor can still withdraw from - the others are already over, one way or
//   another.
const CANCELLABLE_STATUSES = ["pending", "accepted", "waiting_list"];

// Withdrawing without asking the organizers first is a privilege the competition grants; whoever
//   does not have it is sent to the organizers instead. This page lives on a different host than
//   the contact form, so the link has to be absolute.
const contactUrl = (competitionId: string, message: string) =>
  `https://www.worldcubeassociation.org/contact?${new URLSearchParams({
    competitionId,
    contactRecipient: "competition",
    message,
  })}`;

// A step from before submitting changes the registration itself, so leaving it means saving.
function EditingStepButton({
  step,
  form,
  isSubmitting,
  onDone,
}: {
  step: StepConfig;
  form: RegistrationForm;
  isSubmitting: boolean;
  onDone: () => void;
}) {
  const { t } = useT();

  if (step.is_post_step) {
    return (
      <Button width="full" colorPalette="blue" onClick={onDone}>
        {t("competitions.registration_v2.register.view_registration")}
      </Button>
    );
  }

  // With nothing changed there is nothing to submit, so the same button takes the competitor back
  //   to their summary instead of saving.
  return (
    <form.Subscribe
      selector={(state) =>
        state.isDefaultValue
          ? "unchanged"
          : isStepComplete(step, state.values)
            ? "complete"
            : "incomplete"
      }
    >
      {(formStatus) => (
        <Button
          width="full"
          variant={formStatus === "unchanged" ? "outline" : undefined}
          colorPalette={formStatus === "unchanged" ? "blue" : "green"}
          loading={isSubmitting}
          disabled={formStatus === "incomplete"}
          onClick={stepsButtonAction(onDone, form, formStatus !== "unchanged")}
        >
          {formStatus === "unchanged" ? <LuUndo2 /> : <LuSave />}
          {formStatus === "unchanged"
            ? t("competitions.registration_v2.register.view_registration")
            : t("registrations.update")}
        </Button>
      )}
    </form.Subscribe>
  );
}

/**
 * What a competitor sees once they have walked all the steps: what they settled in each of them,
 * with the steps the server marks as priority first. A step the server marks as editable can be opened again in
 * place of its summary, so that the heading the competitor is reading stays where it is.
 */
export default function RegistrationSummary({
  steps,
  competitionInfo,
  registration,
  userId,
  form,
  isSubmitting,
  onStartEditing,
  onWithdrawn,
}: {
  steps: StepConfig[];
  competitionInfo: CompetitionInfo;
  registration: Registration;
  userId: number;
  form: RegistrationForm;
  isSubmitting: boolean;
  onStartEditing: () => void;
  onWithdrawn: () => void;
}) {
  const { t } = useT();
  const confirm = useConfirm();
  const api = useAPI();
  const queryClient = useQueryClient();

  const [editingStepKey, setEditingStepKey] = useState<StepKey>();

  const cancelRegistration = api.useMutation(
    "patch",
    "/v1/registrations/{registrationId}",
    {
      onError: (payload) => showRegistrationError(t, payload),
      onSuccess: (data) => {
        queryClient.setQueryData(
          registrationQueryKey(competitionInfo.id, userId),
          data.registration,
        );
        toaster.create({
          id: "registration-cancelled",
          type: "success",
          description: t(
            "competitions.registration_v2.register.registration_status.cancelled",
          ),
        });
        onWithdrawn();
      },
    },
  );

  const status = registration.competing.registration_status;

  const mayCancelWithoutAsking =
    competitionInfo.registration_info.competitor_can_cancel === "always" ||
    (competitionInfo.registration_info.competitor_can_cancel ===
      "not_accepted" &&
      status !== "accepted") ||
    (competitionInfo.registration_info.competitor_can_cancel === "unpaid" &&
      !registration.payment?.has_paid);

  const requestCancellation = () =>
    confirm({
      content: mayCancelWithoutAsking
        ? t("registrations.delete_confirm")
        : t("competitions.registration_v2.update.delete_confirm_contact"),
    }).then(() => {
      if (mayCancelWithoutAsking) {
        cancelRegistration.mutate({
          params: { path: { registrationId: registration.id } },
          body: { competing: { status: "cancelled" } },
        });
        return;
      }

      window.location.href = contactUrl(
        competitionInfo.id,
        t("competitions.registration_v2.update.delete_contact_message"),
      );
    });

  const stopEditing = () => setEditingStepKey(undefined);

  return (
    <VStack gap={6} alignItems="stretch" width="full">
      {summarySteps(steps).map((step) => {
        const isEditing = editingStepKey === step.key;

        return (
          <VStack key={step.key} gap={4} alignItems="stretch">
            <HStack gap={2}>
              <Heading textStyle="h3">
                {t([
                  `competitions.registration_v2.register.panel.${step.key}.summary_title`,
                  `competitions.registration_v2.register.panel.${step.key}.title`,
                ])}
              </Heading>
              {!isEditing &&
                isStepEditable(step, registration, competitionInfo) && (
                  <IconButton
                    size="sm"
                    variant="ghost"
                    colorPalette="blue"
                    aria-label={t("competition_tabs.form_elements.update")}
                    onClick={() => {
                      onStartEditing();
                      setEditingStepKey(step.key);
                    }}
                  >
                    <LuPencil />
                  </IconButton>
                )}
            </HStack>
            {isEditing ? (
              <>
                <StepContent
                  step={step}
                  competitionInfo={competitionInfo}
                  registration={registration}
                  form={form}
                />
                <EditingStepButton
                  step={step}
                  form={form}
                  isSubmitting={isSubmitting}
                  onDone={stopEditing}
                />
              </>
            ) : (
              <StepSummary
                step={step}
                competitionInfo={competitionInfo}
                registration={registration}
              />
            )}
          </VStack>
        );
      })}

      {CANCELLABLE_STATUSES.includes(status ?? "") && (
        <Button
          width="full"
          variant="outline"
          colorPalette="red"
          loading={cancelRegistration.isPending}
          onClick={requestCancellation}
        >
          <LuTrash2 />
          <Text hideBelow="md">{t("registrations.delete_registration")}</Text>
          <Text hideFrom="md">
            {t("competition_tabs.form_elements.delete")}
          </Text>
        </Button>
      )}
    </VStack>
  );
}
