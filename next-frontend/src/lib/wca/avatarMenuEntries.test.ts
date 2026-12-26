import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { Session } from "@/auth.client";
import type { UserPermissions } from "@/lib/wca/permissions";
import type { AvatarMenu } from "@/types/payload";
import buildAvatarMenuEntries from "./avatarMenuEntries";

const t = ((key: string) => key) as TFunction;
const session = { user: { wcaId: "2010ABCD01" } } as Session;

const emptyPermissions: UserPermissions = {
  can_attend_competitions: { scope: [] },
  can_organize_competitions: { scope: [] },
  can_administer_competitions: { scope: [] },
  can_scoretake_competitions: { scope: [] },
  can_view_delegate_admin_page: { scope: [] },
  can_view_delegate_report: { scope: [] },
  can_edit_delegate_report: { scope: [] },
  can_create_groups: { scope: [] },
  can_read_groups_current: { scope: [] },
  can_read_groups_past: { scope: [] },
  can_edit_groups: { scope: [] },
  can_access_panels: { scope: [] },
  can_request_to_edit_others_profile: { scope: [] },
  can_manage_incidents: { scope: [] },
  can_view_polls: { scope: [] },
  can_view_all_users: { scope: [] },
  can_admin_results: { scope: [] },
  can_create_posts: { scope: [] },
  can_manage_regional_organizations: { scope: [] },
  can_access_cms: { scope: [] },
  can_edit_users: { scope: [] },
  can_see_admin_competitions: { scope: [] },
};

const railsLink = (label: string, href: string, gated = false) => ({
  blockType: "AvatarMenuLink" as const,
  label,
  href,
  isRailsPage: true,
  targetLink: "/dashboard" as const,
  requiredPermission: gated ? ("canAdminResults" as const) : null,
});

const entries: AvatarMenu["entries"] = [
  railsLink("Notifications", "/notifications"),
  { blockType: "AvatarMenuMyResults" },
  {
    blockType: "AvatarMenuGroup",
    header: "Software",
    entries: [
      railsLink("Apps", "/oauth/applications"),
      railsLink("Sidekiq", "/sidekiq/", true),
    ],
  },
  {
    blockType: "AvatarMenuGroup",
    header: "Hidden",
    entries: [railsLink("Sidekiq", "/sidekiq/", true)],
  },
];

describe("buildAvatarMenuEntries", () => {
  it("keeps CMS order, places My Results and drops empty groups", () => {
    expect(buildAvatarMenuEntries(session, entries, t)).toEqual([
      { kind: "rails", label: "Notifications", href: "/notifications" },
      {
        kind: "link",
        label: "layouts.navigation.my_results",
        href: "/persons/2010ABCD01",
      },
      {
        kind: "group",
        header: "Software",
        entries: [
          { kind: "rails", label: "Apps", href: "/oauth/applications" },
        ],
      },
    ]);
  });

  it("hides My Results without a WCA ID", () => {
    expect(
      buildAvatarMenuEntries({ user: {} } as Session, entries.slice(1, 2), t),
    ).toEqual([]);
  });

  it("links known panels to Next.js routes and unknown panels to Rails", () => {
    const permissions: UserPermissions = {
      ...emptyPermissions,
      can_access_panels: { scope: ["wic", "board", "unknown_panel"] },
    };

    expect(buildAvatarMenuEntries(session, [], t, permissions)).toEqual([
      {
        kind: "group",
        header: "layouts.navigation.panel",
        entries: [
          {
            kind: "link",
            label: "layouts.navigation.panels.wic",
            href: "/panel/wic",
            prefetch: false,
          },
          {
            kind: "link",
            label: "layouts.navigation.panels.board",
            href: "/panel/board",
            prefetch: false,
          },
          {
            kind: "rails",
            label: "layouts.navigation.panels.unknown_panel",
            href: "/panel/unknown_panel",
          },
        ],
      },
    ]);
  });
});
