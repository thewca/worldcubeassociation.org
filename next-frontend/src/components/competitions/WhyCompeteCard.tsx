"use client";

import {
  Card,
  HStack,
  Image,
  CloseButton,
  Separator,
  Button,
  Box,
  Collapsible,
} from "@chakra-ui/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Trans } from "react-i18next";
import type { useSession } from "@/auth.client";
import useStoredState from "@/lib/hooks/useStoredState";
import { useT } from "@/lib/i18n/useI18n";
import newcomerImage from "@/assets/newcomer.png";

const MAX_VIEWS = 3;

export default function WhyCompeteCard({
  session,
}: {
  session: Pick<ReturnType<typeof useSession>, "data" | "isPending">;
}) {
  const { t } = useT();
  const [dismissed, setDismissed] = useStoredState(
    false,
    "whyCompeteDismissed",
  );
  const [viewCount, setViewCount] = useStoredState(0, "whyCompeteViewCount");
  const [initialViewCount] = useState(viewCount);
  const isHidden = dismissed || initialViewCount >= MAX_VIEWS || !!session.data;
  const viewRecorded = useRef(false);

  useEffect(() => {
    if (isHidden || session.isPending || viewRecorded.current) return;

    viewRecorded.current = true;
    setViewCount((count) => count + 1);
  }, [isHidden, session.isPending, setViewCount]);

  if (session.isPending) return null;

  return (
    <Collapsible.Root open={!isHidden} lazyMount unmountOnExit maxW="full">
      <Collapsible.Content
        inert={isHidden}
        _open={{ animationName: "none" }}
        _motionReduce={{ animationName: "none" }}
      >
        <Card.Root
          flexDirection="row"
          size={{ base: "sm", md: "lg" }}
          overflow="hidden"
          colorVariant="subtle"
          colorPalette="gray"
          mb="8"
        >
          <Image
            src={newcomerImage.src}
            alt={t("competitions.index.why_compete_image_alt")}
            // Reserve exact width/height of the image while it's loading
            htmlWidth={346}
            htmlHeight={313}
            maxW="1/3"
            lg={{ aspectRatio: "landscape" }}
          />
          <Box flex="1" minW="0">
            <Card.Body gap={{ base: "3", md: "4" }}>
              <HStack justifyContent="space-between">
                <Card.Title>
                  {t("competitions.index.why_compete_title")}
                </Card.Title>
                <CloseButton
                  variant="ghost"
                  onClick={() => setDismissed(true)}
                />
              </HStack>
              <Separator
                size={{ base: "sm", md: "md" }}
                borderColor="currentColor"
              />
              <Card.Description as="div" textStyle={{ base: "xs", md: "body" }}>
                <Trans
                  t={t}
                  i18nKey="competitions.index.why_compete_description_html"
                />
              </Card.Description>
              <Button
                asChild
                variant="pastelSolid"
                alignSelf="flex-start"
                textStyle={{ base: "xs", md: "sm" }}
              >
                <Link href="/faq">{t("homepage.learn_more")}</Link>
              </Button>
            </Card.Body>
          </Box>
        </Card.Root>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
