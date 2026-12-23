import { Box } from "@chakra-ui/react";
import { TFunction } from "i18next";

export default function EventName({
  eventId,
  t,
}: {
  eventId: string;
  t: TFunction;
}) {
  return (
    <>
      <Box as="span" hideFrom="md">
        {t(`events.short.${eventId}`)}
      </Box>
      <Box as="span" hideBelow="md">
        {t(`events.${eventId}`)}
      </Box>
    </>
  );
}
