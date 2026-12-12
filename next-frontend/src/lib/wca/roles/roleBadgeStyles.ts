import type { StaffColor, StaffVariant } from "@/components/RoleBadge";

export type RoleBadgeStyle = { staffColor: StaffColor; variant: StaffVariant };

// Seniority is shown by fill: the most senior ranks are solid, the most junior outlined.
const TEAM_STATUS_VARIANTS: Partial<Record<string, StaffVariant>> = {
  leader: "solid",
  senior_member: "subtle",
  member: "outline",
};

const DELEGATE_STATUS_VARIANTS: Partial<Record<string, StaffVariant>> = {
  senior_delegate: "solid",
  regional_delegate: "solid",
  delegate: "subtle",
  junior_delegate: "outline",
  trainee_delegate: "outline",
};

// A status missing from the maps above gets the "subtle" fill. The API types statuses as plain
//   strings, so a new rank added on the backend can arrive before it is added here.
const variantFor = (
  variants: Partial<Record<string, StaffVariant>>,
  status?: string,
): StaffVariant => (status && variants[status]) || "subtle";

export const teamRoleBadgeStyle = (status?: string): RoleBadgeStyle => ({
  staffColor: "blue",
  variant: variantFor(TEAM_STATUS_VARIANTS, status),
});

export const delegateRoleBadgeStyle = (status?: string): RoleBadgeStyle => ({
  staffColor: "red",
  variant: variantFor(DELEGATE_STATUS_VARIANTS, status),
});

export const officerRoleBadgeStyle: RoleBadgeStyle = {
  staffColor: "yellow",
  variant: "subtle",
};

export const boardRoleBadgeStyle: RoleBadgeStyle = {
  staffColor: "black",
  variant: "subtle",
};
