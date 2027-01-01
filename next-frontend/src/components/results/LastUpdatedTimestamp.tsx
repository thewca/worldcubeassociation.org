"use client";

import { Skeleton, Text } from "@chakra-ui/react";
import { Trans } from "react-i18next";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { useT } from "@/lib/i18n/useI18n";
import { getMediumDateString } from "@/lib/wca/dates";

export default function LastUpdatedTimestamp({
  timestamp,
}: {
  timestamp?: string;
}) {
  const { t } = useT();
  const lng = useLocale();

  return (
    <Text textStyle={{ base: "xs", md: "body" }} color="fg.muted">
      <Trans
        t={t}
        i18nKey="results.last_updated_html"
        values={{
          timestamp: timestamp
            ? getMediumDateString(timestamp, lng)
            : "<dateSkeleton />",
        }}
        components={{
          dateSkeleton: (
            <Skeleton
              as="span"
              display="inline-block"
              verticalAlign="middle"
              width="12ch"
              height="1em"
              aria-hidden="true"
            />
          ),
        }}
      />
    </Text>
  );
}
