import type { Metadata } from "next";
import React, { ComponentProps, Suspense } from "react";

export const metadata: Metadata = {
  title: { absolute: "World Cube Association" },
};
import {
  SimpleGrid,
  GridItem,
  Button,
  Card,
  Separator,
  Box,
  Text,
  VStack,
  Link as ChakraLink,
  LinkBox,
  LinkOverlay,
  Center,
  HStack,
  Float,
  Carousel,
  Alert,
  CloseButton,
} from "@chakra-ui/react";
import { ChakraMarkdown } from "@/components/Markdown";
import AnnouncementsCard from "@/components/AnnouncementsCard";
import { getPayload } from "payload";
import config from "@payload-config";
import { getCachedGlobal } from "@/lib/payload/globals";

import type {
  TextCardBlock,
  FeaturedCompetitionsBlock,
  ImageBannerBlock,
  ImageOnlyCardBlock,
  Media,
  TestimonialsBlock,
  TwoBlocksLevel0Block,
  TwoBlocksLevel1Block,
  TwoBlocksLevel2Block,
  Testimonial,
  AnnouncementsSectionBlock,
  Announcement,
  ColorPaletteSelect,
  Home,
  GrowthStrategy,
} from "@/types/payload";
import Link from "next/link";
import { route } from "nextjs-routes";
import { getT } from "@/lib/i18n/get18n";
import { draftMode } from "next/headers";
import { connection } from "next/server";
import { MediaImage } from "@/components/MediaImage";
import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import CompetitionShortlist from "@/components/competitions/CompetitionShortlist";
import ClaimWcaIdAlert from "@/components/ClaimWcaIdAlert";
import OpenapiError from "@/components/ui/openapiError";
import { getSession } from "@/auth";
import { serverClientWithToken } from "@/lib/wca/wcaAPI";
import { LuX } from "react-icons/lu";

export { generateLocaleStaticParams as generateStaticParams } from "@/lib/i18n/generateLocaleStaticParams";

type TwoBlocksUnion =
  TwoBlocksLevel0Block | TwoBlocksLevel1Block | TwoBlocksLevel2Block;

type TwoBlocksRatio = TwoBlocksUnion["ratio"];
type TwoBlocksSpanConfig = { left: number; right: number };

// The gaps between blocks and the padding around them read as one rhythm, so they
//   share a value rather than drifting apart.
const HOMEPAGE_SPACING = { base: "3.5", md: "6", lg: "8" };

const RATIO_GRID_MAP: Record<TwoBlocksRatio, TwoBlocksSpanConfig> = {
  "1/3 & 2/3": { left: 1, right: 2 },
  "2/3 & 1/3": { left: 2, right: 1 },
  "1/2 & 1/2": { left: 1, right: 1 },
  "1/4 & 3/4": { left: 1, right: 3 },
  "3/4 & 1/4": { left: 3, right: 1 },
};

const TextCard = ({ block }: { block: TextCardBlock }) => {
  return (
    <Card.Root
      colorPalette={block.colorPalette}
      colorVariant="solid"
      width="full"
    >
      {block.headerImage && (
        <MediaImage
          media={block.headerImage as Media}
          aspectRatio="3/1"
          borderTopRadius="wca"
        />
      )}
      <Card.Body>
        <Card.Title textStyle={{ base: "h3", md: "h2" }}>
          {block.heading}
        </Card.Title>
        {block.separatorAfterHeading && <Separator size="md" />}
        <ChakraMarkdown
          paragraphAs={Card.Description}
          textStyle="body"
          listProps={{ textStyle: "body" }}
        >
          {block.bodyMarkdown}
        </ChakraMarkdown>
      </Card.Body>
      {block.buttons && block.buttons.length > 0 && (
        <Card.Footer asChild>
          <HStack>
            {block.buttons.map((button) => (
              <Button
                key={button.id}
                asChild
                variant={
                  button.inheritColorScheme ? "pastelOutline" : "pastelSolid"
                }
              >
                <ChakraLink
                  color="colorPalette.contrast"
                  textStyle={undefined}
                  href={button.hyperlink}
                  target={button.newTab ? "_blank" : undefined}
                  rel={button.newTab ? "noopener noreferrer" : undefined}
                >
                  {button.displayText}
                </ChakraLink>
              </Button>
            ))}
          </HStack>
        </Card.Footer>
      )}
    </Card.Root>
  );
};

const AnnouncementsSection = ({
  block,
}: {
  block: AnnouncementsSectionBlock;
}) => {
  const mainAnnouncement = block.mainAnnouncement as Announcement;
  const furtherAnnouncements =
    block.furtherAnnouncements?.map(
      (announcement) => announcement as Announcement,
    ) || [];

  return (
    <AnnouncementsCard
      hero={mainAnnouncement}
      others={furtherAnnouncements}
      colorPalette={block.colorPalette}
      showSeeAll={block.showSeeAll}
    />
  );
};

const BannerImageWithGradient = ({
  mainImage,
  gradientDirection,
  boxWidth,
}: {
  mainImage: Media;
  gradientDirection: "left" | "right";
  boxWidth: ComponentProps<typeof Box>["width"];
}) => {
  return (
    <Box
      width={boxWidth}
      // A right-side image follows the text in the markup, so move it above on small screens.
      order={{ base: -1, md: 0 }}
    >
      <MediaImage
        media={mainImage as Media}
        sizes="100vw"
        width="full"
        height={{ base: "auto", md: "full" }}
        aspectRatio={
          mainImage.width && mainImage.height
            ? `${mainImage.width} / ${mainImage.height}`
            : undefined
        }
        maxHeight="sm"
        align="left top"
        maskImage={{
          base: "linear-gradient(to bottom, black 75%, transparent)",
          md: `linear-gradient(to ${gradientDirection}, black, black, transparent)`,
        }}
      />
    </Box>
  );
};

const ImageBanner = ({ block }: { block: ImageBannerBlock }) => {
  return (
    <Card.Root
      flexDirection={{ base: "column", md: "row" }}
      // Always keep main image and its gradient on the left side
      _rtl={{ flexDirection: { base: "column", md: "row-reverse" } }}
      colorPalette={block.colorPalette}
      colorVariant="solid"
      width="full"
      maxHeight={{ base: "none", md: "xs" }}
      overflow="hidden"
    >
      {block.imagePosition === "left" && (
        <BannerImageWithGradient
          mainImage={block.mainImage as Media}
          gradientDirection="right"
          boxWidth={{ base: "full", md: block.heading ? "1/2" : "full" }}
        />
      )}
      {block.heading && (
        <Card.Body justifyContent="center">
          <Card.Title
            colorPalette={block.headingColor}
            textStyle={{ base: "h3", md: "h2", xl: "h1" }}
          >
            {block.heading}
          </Card.Title>
          <ChakraMarkdown
            paragraphAs={Card.Description}
            textStyle={{ base: "body", md: "s2" }}
            listProps={{ textStyle: { base: "body", md: "s2" } }}
          >
            {block.bodyMarkdown}
          </ChakraMarkdown>
          {block.bgImage && (
            <Float
              placement="bottom-end"
              width={`${block.bgSize}%`}
              height={`${block.bgSize}%`}
              offset={28}
            >
              <MediaImage
                media={block.bgImage as Media}
                width="auto"
                height="full"
                fit="contain"
              />
            </Float>
          )}
        </Card.Body>
      )}
      {block.imagePosition === "right" && (
        <BannerImageWithGradient
          mainImage={block.mainImage as Media}
          gradientDirection="left"
          boxWidth={{ base: "full", md: block.heading ? "1/2" : "full" }}
        />
      )}
    </Card.Root>
  );
};

const ImageOnlyCardImage = ({ block }: { block: ImageOnlyCardBlock }) => {
  return (
    <MediaImage
      media={block.mainImage as Media}
      altFallback={block.heading}
      aspectRatio="2/1"
      maxHeight="10rem" // somewhat arbitrary, if you have a better idea please shout!
    />
  );
};

const ImageOnlyCard = ({ block }: { block: ImageOnlyCardBlock }) => {
  // Payload types an optional parameter as undefined or null, but Chakra only wants undefined
  const href = block.url ?? undefined;
  return (
    <LinkBox asChild>
      <Card.Root
        interactive={!!href}
        className={href ? "group" : undefined}
        overflow="hidden"
        colorPalette={block.colorPalette}
        colorVariant="solid"
        width="full"
      >
        <LinkOverlay
          href={href}
          aria-label={block.heading ?? undefined}
          target={block.newTab ? "_blank" : undefined}
          rel={block.newTab ? "noopener noreferrer" : undefined}
        />
        {block.textPosition === "bottom" && (
          <ImageOnlyCardImage block={block} />
        )}
        {block.heading && (
          <Card.Body>
            <Card.Title textStyle="h2">{block.heading}</Card.Title>
          </Card.Body>
        )}
        {block.textPosition === "top" && <ImageOnlyCardImage block={block} />}
      </Card.Root>
    </LinkBox>
  );
};

const FeaturedCompetition = async ({
  competitionId,
  colorPalette,
}: {
  competitionId: string;
  colorPalette: ColorPaletteSelect;
}) => {
  await connection();
  const { t, lng } = await getT();
  const {
    data: competition,
    error,
    response,
  } = await getCompetitionInfo(competitionId);

  if (error) return <OpenapiError t={t} response={response} />;

  const featuredCompetition = {
    city: competition.location.city,
    country_iso2: competition.location.country_iso2,
    start_date: competition.start_date,
    end_date: competition.end_date,
    spots_left: competition.registration_info.spots_left,
    registration_close: competition.registration_info.closes_at,
  };

  return (
    <Card.Root
      asChild
      interactive
      className="group"
      colorPalette={colorPalette}
      colorVariant="solid"
      height="full"
    >
      <Link
        href={route({
          pathname: "/competitions/[competitionId]",
          query: { competitionId: competition.id },
        })}
      >
        <Card.Body>
          <Card.Title textStyle={{ base: "h3", md: "h2" }} flex="1">
            {competition.name}
          </Card.Title>
          <CompetitionShortlist
            comp={featuredCompetition}
            t={t}
            lng={lng}
            items={["city", "start_date", "spots_left"]}
          />
        </Card.Body>
      </Link>
    </Card.Root>
  );
};

const FeaturedCompetitions = async ({
  block,
}: {
  block: FeaturedCompetitionsBlock;
}) => {
  const { t } = await getT();

  return (
    <Card.Root width="full">
      <Card.Body>
        <Card.Title asChild>
          <HStack justify="space-between" wrap="wrap">
            <Text textStyle={{ base: "h2", md: "h1" }}>
              {t("competitions.index.titles.upcoming")}
            </Text>
            <Button asChild variant="pastelSolid">
              <ChakraLink asChild textStyle={undefined}>
                <Link href="/competitions">
                  {t("competitions.index.all_competitions")}
                </Link>
              </ChakraLink>
            </Button>
          </HStack>
        </Card.Title>
        <SimpleGrid
          columns={{ base: 1, md: block.competitions?.length }}
          gap={4}
        >
          <Suspense>
            {block.competitions?.map((featuredComp) => (
              <FeaturedCompetition
                key={featuredComp.id}
                competitionId={featuredComp.competitionId}
                colorPalette={featuredComp.colorPalette}
              />
            ))}
          </Suspense>
        </SimpleGrid>
      </Card.Body>
    </Card.Root>
  );
};

const TestimonialsSpinner = ({ block }: { block: TestimonialsBlock }) => {
  const slides = block.slides;

  return (
    <Carousel.Root
      orientation="vertical"
      slideCount={slides.length}
      width="full"
      maxHeight="lg"
      loop
      position="relative"
    >
      <Carousel.ItemGroup width="full">
        {slides.map((slide, i) => {
          const testimonial = slide.testimonial as Testimonial;

          return (
            <Carousel.Item key={slide.id} index={i} asChild>
              <Card.Root
                colorVariant="solid"
                flexDirection={{ base: "column", md: "row" }}
                overflow="hidden"
                colorPalette={slide.colorPalette}
              >
                <MediaImage
                  media={testimonial.image as Media}
                  altFallback={testimonial.punchline}
                  maxW={{ base: "full", md: "1/3" }}
                />
                <Card.Body>
                  <Card.Title textStyle={{ base: "h3", md: "h1" }}>
                    {testimonial.punchline}
                  </Card.Title>
                  <Separator size="md" />
                  <ChakraMarkdown
                    paragraphAs={Card.Description}
                    textStyle="quote"
                    listProps={{ textStyle: "quote" }}
                  >
                    {testimonial.fullTestimonialMarkdown!}
                  </ChakraMarkdown>
                  <Text>{testimonial.whoDunnit}</Text>
                </Card.Body>
              </Card.Root>
            </Carousel.Item>
          );
        })}
        <Float placement="middle-end" offset={8}>
          <Carousel.Control>
            <Carousel.Indicators />
          </Carousel.Control>
        </Float>
      </Carousel.ItemGroup>
    </Carousel.Root>
  );
};

type VerticalLayout =
  Home["layout"] | TwoBlocksUnion["left"] | TwoBlocksUnion["right"];

const renderVerticalLayout = (
  verticalLayout: VerticalLayout,
  level: number = 0,
  growthStrategy?: GrowthStrategy,
) => {
  return (
    <VStack
      gap={HOMEPAGE_SPACING}
      justifyContent={
        growthStrategy === "justify" ? "space-between" : undefined
      }
    >
      {verticalLayout.map((entry) => {
        return (
          <Box
            key={entry.id}
            asChild
            flexGrow={growthStrategy === "grow" ? "1" : undefined}
            // In case of justifying the space, a stack with one single child (CSS :only-child)
            //   cannot push it towards the beginning and end simultaneously. So in that case,
            //   also grow if the selected strategy is `justify`, to simulate the visual impression
            //   of "filling" the container like it would be if there was more than one item.
            _only={{ flexGrow: growthStrategy === "justify" ? "1" : undefined }}
          >
            {renderBlock(entry, level, growthStrategy)}
          </Box>
        );
      })}
    </VStack>
  );
};

const renderHorizontalSplit = (
  entry: TwoBlocksUnion,
  level: number,
  growthStrategy?: GrowthStrategy,
) => {
  const { left: leftCols, right: rightCols } = RATIO_GRID_MAP[entry.ratio];

  const totalCols = leftCols + rightCols;
  const foldMd = level <= 1;

  // If a parent horizontal splitter has a `grow` strategy,
  //   it will look weird if children in either half of the splitter don't grow.
  // So make sure that any `grow` splitter passes down "at least" `justify` as a base strategy.
  const fallbackGrowthStrategy =
    growthStrategy === "grow" ? "justify" : undefined;

  return (
    <SimpleGrid
      columns={{ base: 1, md: foldMd ? 1 : totalCols, lg: totalCols }}
      gap={HOMEPAGE_SPACING}
      width="full"
    >
      <GridItem
        colSpan={{ base: 1, md: foldMd ? 1 : leftCols, lg: leftCols }}
        asChild
      >
        {renderVerticalLayout(
          entry.left,
          level,
          entry.growthStrategy || fallbackGrowthStrategy,
        )}
      </GridItem>
      <GridItem
        colSpan={{ base: 1, md: foldMd ? 1 : rightCols, lg: rightCols }}
        asChild
      >
        {renderVerticalLayout(
          entry.right,
          level,
          entry.growthStrategy || fallbackGrowthStrategy,
        )}
      </GridItem>
    </SimpleGrid>
  );
};

type LayoutBlock = VerticalLayout[number];

const renderBlock = (
  entry: LayoutBlock,
  level: number,
  growthStrategy?: GrowthStrategy,
) => {
  switch (entry.blockType) {
    case "twoBlocksLevel0":
    case "twoBlocksLevel1":
    case "twoBlocksLevel2":
      return renderHorizontalSplit(entry, level + 1, growthStrategy);
    case "TextCard":
      return <TextCard block={entry} />;
    case "AnnouncementsSection":
      return <AnnouncementsSection block={entry} />;
    case "ImageBanner":
      return <ImageBanner block={entry} />;
    case "ImageOnlyCard":
      return <ImageOnlyCard block={entry} />;
    case "FeaturedComps":
      return <FeaturedCompetitions block={entry} />;
    case "TestimonialsSpinner":
      return <TestimonialsSpinner block={entry} />;

    default:
      return null;
  }
};

const PayloadContents = async () => {
  const { isEnabled: isDraftMode } = await draftMode();
  const { lng } = await getT();
  const homepage = isDraftMode
    ? await (
        await getPayload({ config })
      ).findGlobal({
        slug: "home",
        draft: true,
        locale: lng,
        fallbackLocale: "en",
      })
    : await getCachedGlobal("home");

  const homepageEntries = homepage.layout;

  if (homepageEntries.length === 0) {
    return (
      <Center py={HOMEPAGE_SPACING} asChild>
        <Text>
          {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
          No homepage content yet, go ahead and{" "}
          <ChakraLink asChild>
            <Link
              href={route({ pathname: "/payload/[[...segments]]", query: {} })}
            >
              {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
              add some!
            </Link>
          </ChakraLink>
        </Text>
      </Center>
    );
  }

  return (
    <Center py={HOMEPAGE_SPACING} asChild>
      {renderVerticalLayout(homepageEntries)}
    </Center>
  );
};

async function SignedOutAlert({
  searchParams,
}: {
  searchParams: Promise<{ signed_out?: string }>;
}) {
  const { t } = await getT();

  // Rails redirects here with this flag once it has ended its own session.
  //   Dismissing links back to the bare homepage, which drops the flag.
  const { signed_out: signedOut } = await searchParams;

  return (
    signedOut === "true" && (
      <Box pt={HOMEPAGE_SPACING}>
        <Alert.Root status="success">
          <Alert.Indicator />
          <Alert.Title>{t("devise.sessions.destroy.success")}</Alert.Title>
          <CloseButton asChild pos="relative" top="-2" insetEnd="-2">
            <Link href="/">
              <LuX />
            </Link>
          </CloseButton>
        </Alert.Root>
      </Box>
    )
  );
}

async function ClaimWcaIdAlertSection() {
  const session = await getSession();

  // Users who already have a WCA ID never need to claim one; skipping the API
  //   call keeps the homepage request-free for most signed-in visitors.
  if (!session || session.user.wcaId) {
    return null;
  }

  const { data, error, response } = await serverClientWithToken(
    session.accessToken,
  ).GET("/v1/users/me/should_claim_wca_id");

  if (error) {
    const { t } = await getT();
    return (
      <Box pt={HOMEPAGE_SPACING}>
        <OpenapiError t={t} response={response} />
      </Box>
    );
  }

  if (!data.should_claim_wca_id) {
    return null;
  }

  return (
    <ClaimWcaIdAlert initialShouldClaimWcaId={data} pt={HOMEPAGE_SPACING} />
  );
}

export default function Homepage({
  searchParams,
}: {
  searchParams: Promise<{ signed_out?: string }>;
}) {
  return (
    <Box
      width="full"
      maxWidth="homepageMaxWidth"
      mx="auto"
      px={HOMEPAGE_SPACING}
    >
      <Suspense>
        <SignedOutAlert searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <ClaimWcaIdAlertSection />
      </Suspense>
      <PayloadContents />
    </Box>
  );
}
