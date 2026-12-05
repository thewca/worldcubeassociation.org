import wcaSocialImage from "../../../../../../../app/assets/images/og-wca_logo.png";
import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import type { Metadata } from "next";
import { connection } from "next/server";
import ConfirmProvider from "@/providers/ConfirmProvider";
import { getT } from "@/lib/i18n/get18n";
import {
  getCompetitionPreviewDescription,
  getCompetitionPreviewImage,
} from "@/lib/wca/competitions/linkPreview";

type TitleProps = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({
  params,
}: TitleProps): Promise<Metadata> {
  // Locale selection reads request cookies and headers, so generate metadata at request time.
  await connection();

  const { competitionId } = await params;
  const { t, lng } = await getT();

  const { data: competitionInfo, error } =
    await getCompetitionInfo(competitionId);

  if (error || !competitionInfo) return { title: "Competition Not Found" };

  const description = getCompetitionPreviewDescription(competitionInfo, lng, {
    multipleLocations: t("competitions.competition_info.multiple_locations", {
      defaultValue: "Multiple locations",
    }),
    eventName: (eventId) => t(`events.${eventId}`, { defaultValue: eventId }),
  });
  const previewImage = getCompetitionPreviewImage(competitionInfo) ?? {
    url: wcaSocialImage.src,
    alt: t("logo.title", { defaultValue: "WCA Logo" }),
  };

  return {
    title: competitionInfo.name,
    description,
    alternates: { canonical: `/competitions/${competitionId}` },
    openGraph: {
      type: "website",
      url: `/competitions/${competitionId}`,
      title: competitionInfo.name,
      description,
      siteName: "World Cube Association",
      images: [previewImage],
    },
    twitter: {
      card: "summary_large_image",
      title: competitionInfo.name,
      description,
      images: [previewImage],
    },
  };
}

export default function CompetitionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ConfirmProvider>{children}</ConfirmProvider>;
}
