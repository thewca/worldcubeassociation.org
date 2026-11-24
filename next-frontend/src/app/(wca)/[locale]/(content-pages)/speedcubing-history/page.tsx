import { Box, Center, Heading, Image, Text, VStack } from "@chakra-ui/react";
import Quote from "@/components/Quote";
import { getCachedGlobal } from "@/lib/payload/globals";
import { Media } from "@/types/payload";
import { ChakraMarkdown } from "@/components/Markdown";
import { getT } from "@/lib/i18n/get18n";
import { Metadata } from "next";

export { generateLocaleStaticParams as generateStaticParams } from "@/lib/i18n/generateLocaleStaticParams";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("layouts.navigation.speedcubing_history"),
  };
}

export default async function SpeedcubingHistory() {
  const { t, lng } = await getT();

  const historyPage = await getCachedGlobal("speedcubing-history-page", lng);

  const historyItems = historyPage.blocks;

  if (historyItems.length === 0) {
    return (
      <Heading>
        {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
        No History Items, add some!
      </Heading>
    );
  }

  return (
    <VStack gap="8" width="full" alignItems="left">
      <Heading size="5xl">{t("speedcubing_history.title")}</Heading>
      {historyItems.map((item) => {
        switch (item.blockType) {
          case "quote": {
            return (
              <Quote
                key={item.id}
                content={item.contentMarkdown!}
                author={item.quotedPerson}
              />
            );
          }
          case "paragraph": {
            return (
              <ChakraMarkdown key={item.id}>
                {item.contentMarkdown!}
              </ChakraMarkdown>
            );
          }
          case "captionedImage": {
            const image = item.image as Media;
            return (
              <Center key={item.id}>
                <Box>
                  <Image src={image.url!} alt={item.caption} />
                  <Text>{item.caption}</Text>
                </Box>
              </Center>
            );
          }
        }
      })}
    </VStack>
  );
}
