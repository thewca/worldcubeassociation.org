import { getCachedGlobal } from "@/lib/payload/globals";
import { Heading, VStack } from "@chakra-ui/react";
import { CallToActionBlock } from "@/components/about/CallToAction";
import Quote from "@/components/Quote";
import AboutUsItem from "@/components/about/AboutUsItem";
import { Media } from "@/types/payload";
import { Metadata } from "next";
import { getT } from "@/lib/i18n/get18n";

export { generateLocaleStaticParams as generateStaticParams } from "@/lib/i18n/generateLocaleStaticParams";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("layouts.navigation.about"),
  };
}
export default async function About() {
  const { t, lng } = await getT();

  const aboutPage = await getCachedGlobal("about-us-page", lng);

  const aboutItems = aboutPage.blocks;

  if (aboutItems.length === 0) {
    return (
      <Heading>
        {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
        No About Items, add some!
      </Heading>
    );
  }

  return (
    <VStack gap="8" width="full" alignItems="left">
      <Heading size="5xl">{t("homepage.about_us.title")}</Heading>
      {aboutItems.map((item) => {
        switch (item.blockType) {
          case "callToAction":
            return (
              <CallToActionBlock
                key={item.id}
                content={item.contentMarkdown!}
                buttons={item.buttons}
              />
            );
          case "quote": {
            return (
              <Quote
                key={item.id}
                content={item.contentMarkdown!}
                author={item.quotedPerson}
              />
            );
          }
          case "simpleItem": {
            return (
              <AboutUsItem
                key={item.id}
                title={item.title}
                contentMarkdown={item.contentMarkdown!}
                image={item.image! as Media}
              />
            );
          }
        }
      })}
    </VStack>
  );
}
