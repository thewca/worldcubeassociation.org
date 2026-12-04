import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import type { Metadata } from "next";
import { connection } from "next/server";
import ConfirmProvider from "@/providers/ConfirmProvider";
import { getT } from "@/lib/i18n/get18n";
import {
  competitionPreviewImageSize,
  getCompetitionPreviewDescription,
  getCompetitionPreviewImage,
  isWcaCompetitionImageUrl,
} from "@/lib/wca/competitions/socialPreview";

type TitleProps = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({
  params,
}: TitleProps): Promise<Metadata> {
  // Luxon reads the current time while formatting competition dates.
  await connection();

  const { competitionId } = await params;
  const { lng } = await getT();

  const { data: competitionInfo, error } =
    await getCompetitionInfo(competitionId);

  if (error || !competitionInfo) return { title: "Competition Not Found" };

  const description = getCompetitionPreviewDescription(competitionInfo, lng);
  const informationImage = getCompetitionPreviewImage(competitionInfo);
  const socialImageUrl = new URL(
    `/competitions/${encodeURIComponent(competitionId)}/social-image`,
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  ).toString();
  const image =
    informationImage && !isWcaCompetitionImageUrl(informationImage.url)
      ? informationImage
      : {
          url: socialImageUrl,
          alt:
            informationImage?.alt ??
            `${competitionInfo.name} competition preview`,
          ...competitionPreviewImageSize,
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
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: competitionInfo.name,
      description,
      images: [image],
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
