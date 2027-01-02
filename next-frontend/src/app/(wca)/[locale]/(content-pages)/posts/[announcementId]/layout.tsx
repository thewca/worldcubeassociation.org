import type { ReactNode } from "react";
import { Link, VStack } from "@chakra-ui/react";
import NextLink from "next/link";
import { LuArrowLeft } from "react-icons/lu";
import { getT } from "@/lib/i18n/get18n";

export default async function AnnouncementLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { t } = await getT();
  return (
    <VStack align="stretch" gap="8" py={8}>
      <Link asChild>
        <NextLink href="/posts">
          <LuArrowLeft />
          {t("homepage.announcements")}
        </NextLink>
      </Link>
      {children}
    </VStack>
  );
}
