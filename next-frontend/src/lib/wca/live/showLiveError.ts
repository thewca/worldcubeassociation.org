import type { TFunction } from "i18next";
import { toaster } from "@/components/ui/toaster";
import type { LiveError } from "@/types/live";

export default function showLiveError(
  t: TFunction,
  { error }: LiveError,
  fallbackMessage: string,
) {
  // i18n-tasks-use t("competitions.live.errors.-1000")
  // i18n-tasks-use t("competitions.live.errors.-1001")
  // i18n-tasks-use t("competitions.live.errors.-1002")
  // i18n-tasks-use t("competitions.live.errors.-1003")
  // i18n-tasks-use t("competitions.live.errors.-1004")
  // i18n-tasks-use t("competitions.live.errors.-1005")
  // i18n-tasks-use t("competitions.live.errors.-1006")
  // i18n-tasks-use t("competitions.live.errors.-1007")
  // i18n-tasks-use t("competitions.live.errors.-2000")
  // i18n-tasks-use t("competitions.live.errors.-2001")
  // i18n-tasks-use t("competitions.live.errors.-2002")
  // i18n-tasks-use t("competitions.live.errors.-2003")
  // i18n-tasks-use t("competitions.live.errors.-2004")
  // i18n-tasks-use t("competitions.live.errors.-3000")
  // i18n-tasks-use t("competitions.live.errors.-3001")
  // i18n-tasks-use t("competitions.live.errors.-3002")
  toaster.create({
    type: "error",
    description: t(`competitions.live.errors.${error}`, {
      defaultValue: fallbackMessage,
    }),
  });
}
