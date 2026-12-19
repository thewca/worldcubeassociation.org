import type { ReactNode } from "react";
import { Heading, HStack, VStack } from "@chakra-ui/react";
import LiveCompetitionSearch from "./LiveCompetitionSearch";
import { getT } from "@/lib/i18n/get18n";

export default async function LiveCompetitionsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { t } = await getT();
  return (
    <VStack align="stretch" gap="4" width="full">
      <HStack justifyContent="space-between" wrap="wrap" gap="4">
        <Heading textStyle="h1">{t("competitions.live.title")}</Heading>
        <LiveCompetitionSearch />
      </HStack>
      {children}
    </VStack>
  );
}
