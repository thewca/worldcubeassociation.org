import { hasPassed } from "@/lib/wca/dates";
import type { components } from "@/types/openapi";

type CompetingStepParameters =
  components["schemas"]["CompetingStepConfig"]["parameters"];
type Registration = components["schemas"]["RegistrationDataV2"];
type CompetitionInfo = components["schemas"]["V1CompetitionInfo"];

/**
 * Whether the competitor may still change what they signed up for. Organizers keep editing open
 * for pending and waitlisted competitors even when the competition as a whole no longer allows
 * changes, and a withdrawn competitor may always sign up again - but a rejected one has nothing
 * left to do but read the outcome. Once the event change deadline has passed or the competition
 * has started, the server refuses every change except signing up again: this mirrors
 * `Competition#registration_edits_currently_permitted?` in the Rails backend.
 */
export default function canEditRegistration(
  parameters: CompetingStepParameters,
  registration: Registration,
  competitionInfo: CompetitionInfo,
) {
  const status = registration.competing.registration_status;

  if (status === "cancelled") return true;

  const isEditWindowClosed =
    hasPassed(competitionInfo.registration_info.event_change_deadline) ||
    hasPassed(competitionInfo.start_date);

  if (isEditWindowClosed) return false;

  switch (status) {
    case "rejected":
      return false;
    case "pending":
    case "waiting_list":
      return true;
    default:
      return parameters.allow_registration_edits;
  }
}
