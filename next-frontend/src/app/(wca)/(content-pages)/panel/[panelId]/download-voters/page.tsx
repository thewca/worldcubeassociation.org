import { Button, Heading, Stack, VStack } from "@chakra-ui/react";
import { LuDownload } from "react-icons/lu";
import RailsLink from "@/components/RailsLink";
import { getT } from "@/lib/i18n/get18n";
import { requirePanelPage } from "@/lib/wca/panel/access.server";

export default async function DownloadVotersPage({
  params,
}: {
  params: Promise<{ panelId: string }>;
}) {
  const { panelId } = await params;
  await requirePanelPage(panelId, "download-voters");
  const { t } = await getT();

  const voterDownloadLinks = [
    {
      href: "/admin/all-voters",
      label: t("panel.download_voters.all_voting_members"),
    },
    {
      href: "/admin/leader-senior-voters",
      label: t("panel.download_voters.leaders_and_seniors"),
    },
    {
      href: "/admin/regional-voters",
      label: t("panel.download_voters.regionals"),
    },
  ];

  return (
    <VStack align="start" gap="4" width="full">
      <Heading as="h2" textStyle="h3">
        {t("panel.pages.download_voters")}
      </Heading>
      <Stack direction={{ base: "column", sm: "row" }} gap="3" wrap="wrap">
        {voterDownloadLinks.map(({ href, label }) => (
          <Button key={href} asChild variant="outline">
            <RailsLink href={href} unstyled>
              <LuDownload />
              {label}
            </RailsLink>
          </Button>
        ))}
      </Stack>
    </VStack>
  );
}
