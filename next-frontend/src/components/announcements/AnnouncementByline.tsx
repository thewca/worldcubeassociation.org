import { ClientOnly } from "@chakra-ui/react";
import { DateTime } from "luxon";
import LocalDateTime from "@/components/LocalDateTime";
import { Announcement } from "@/types/payload";

/// Phase 2 prefixes this with "Posted by {team name} | ".
export default function AnnouncementByline({
  announcement,
}: {
  announcement: Announcement;
}) {
  // Payload's admin picker stores a date-only value as 12:00 UTC on the chosen
  // day, so format it in UTC: the visitor's zone could move it a day ahead.
  // Luxon's ISO parser reads the clock, so defer the date to let the
  // announcement prerender.
  return (
    <ClientOnly>
      <LocalDateTime
        isoDateTime={announcement.publishedAt}
        format={DateTime.DATE_FULL}
        timeZone="utc"
      />
    </ClientOnly>
  );
}
