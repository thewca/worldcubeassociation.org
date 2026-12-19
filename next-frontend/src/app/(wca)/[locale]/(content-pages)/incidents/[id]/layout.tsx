import type { ReactNode } from "react";
import { Link, VStack } from "@chakra-ui/react";
import NextLink from "next/link";
import { LuArrowLeft } from "react-icons/lu";
import { getT } from "@/lib/i18n/get18n";

export default async function IncidentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { t } = await getT();
  return (
    <VStack gap="8" width="full" alignItems="stretch">
      <Link asChild>
        <NextLink href="/incidents">
          <LuArrowLeft />
          {t("incidents_log.back_to_log")}
        </NextLink>
      </Link>

      {children}
    </VStack>
  );
}
