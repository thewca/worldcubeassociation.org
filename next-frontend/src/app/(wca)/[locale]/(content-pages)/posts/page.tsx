import { Suspense } from "react";
import { Box, Card, Heading, Input, Text, VStack } from "@chakra-ui/react";
import type { Metadata } from "next";
import { findCached } from "@/lib/payload/collections";
import { getT } from "@/lib/i18n/get18n";
import { AnnouncementCard } from "@/components/announcements/AnnouncementCard";
import { announcementColorPalette } from "@/components/announcements/announcement";
import { Announcement } from "@/types/payload";
import AnnouncementsPagination from "@/app/(wca)/[locale]/(content-pages)/posts/announcementsPagination";
import AnnouncementsSearch from "@/app/(wca)/[locale]/(content-pages)/posts/announcementsSearch";
import Loading from "@/components/ui/loading";

export const metadata: Metadata = {
  title: "Announcements",
};

const ANNOUNCEMENTS_PER_PAGE = 10;

type AnnouncementsPageProps = {
  searchParams: Promise<{ [key: string]: string | undefined }>;
};

export default async function AnnouncementsPage({
  searchParams,
}: AnnouncementsPageProps) {
  const { t } = await getT();

  return (
    <Box py={8}>
      <Card.Root size="md">
        <Card.Header>
          <Heading textStyle="h1">{t("homepage.announcements")}</Heading>
        </Card.Header>
        <Card.Body>
          <VStack align="stretch" gap={8}>
            <Suspense
              fallback={
                <Input
                  disabled
                  placeholder={t("posts.search")}
                  aria-label={t("posts.search")}
                />
              }
            >
              <SearchField searchParams={searchParams} />
            </Suspense>
            <Suspense fallback={<Loading />}>
              <AnnouncementsList searchParams={searchParams} />
            </Suspense>
          </VStack>
        </Card.Body>
      </Card.Root>
    </Box>
  );
}

async function SearchField({ searchParams }: AnnouncementsPageProps) {
  const { q } = await searchParams;
  return <AnnouncementsSearch searchQuery={q} />;
}

async function AnnouncementsList({ searchParams }: AnnouncementsPageProps) {
  const { page = "1", q } = await searchParams;
  const currentPage = Math.max(parseInt(page, 10) || 1, 1);

  const { t } = await getT();
  const announcements = await findCached(
    "announcements",
    {
      where: q
        ? { or: [{ title: { like: q } }, { summary: { like: q } }] }
        : undefined,
      sort: "-publishedAt",
      page: currentPage,
      limit: ANNOUNCEMENTS_PER_PAGE,
    },
    "minutes",
  );

  const firstIndexOnPage = (currentPage - 1) * ANNOUNCEMENTS_PER_PAGE;

  const emptyMessage = q
    ? t("posts.no_search_results")
    : t("posts.no_announcements");

  return (
    <>
      {announcements.docs.length === 0 ? (
        <Text>{emptyMessage}</Text>
      ) : (
        announcements.docs.map((announcement: Announcement, index) => (
          <AnnouncementCard
            key={announcement.id}
            announcement={announcement}
            colorPalette={announcementColorPalette(firstIndexOnPage + index)}
          />
        ))
      )}

      <AnnouncementsPagination
        page={currentPage}
        totalAnnouncements={announcements.totalDocs}
        pageSize={ANNOUNCEMENTS_PER_PAGE}
        searchQuery={q}
      />
    </>
  );
}
