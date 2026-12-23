"use client";

import React from "react";
import { Button, Card, Float, Heading, HStack } from "@chakra-ui/react";
import MyResultsIcon from "@/components/icons/MyResultsIcon";
import { useT } from "@/lib/i18n/useI18n";

interface MedalSummaryCardProps {
  gold: number;
  silver: number;
  bronze: number;
  selectedMedals: number[];
  toggleMedal: (medal: number) => void;
}

const MedalSummaryCard: React.FC<MedalSummaryCardProps> = ({
  gold,
  silver,
  bronze,
  selectedMedals,
  toggleMedal,
}) => {
  const { t } = useT();

  const wonMedals = [
    { position: 1, name: "gold", count: gold } as const,
    { position: 2, name: "silver", count: silver } as const,
    { position: 3, name: "bronze", count: bronze } as const,
  ].filter(({ count }) => count > 0);

  return (
    <Card.Root colorVariant="solid" colorPalette="yellow" overflow="hidden">
      <Float placement="middle-end" offsetX="20">
        <MyResultsIcon
          boxSize="13rem"
          color="colorPalette.contrast"
          opacity="0.3"
        />
      </Float>
      <Card.Body>
        <Card.Title textStyle="s4">
          {t("persons.show.medal_collection")}
        </Card.Title>
        <HStack
          role="group"
          aria-label={t("persons.show.medal_collection")}
          wrap="wrap"
          gap="2"
        >
          {wonMedals.map(({ position, name, count }) => {
            const isSelected = selectedMedals.includes(position);

            return (
              <Button
                key={name}
                variant="plain"
                flex="1"
                minWidth="fit-content"
                height="auto"
                gap="1.5"
                paddingInline="2"
                paddingBlock="1.5"
                alignItems="baseline"
                aria-pressed={isSelected}
                onClick={() => toggleMedal(position)}
                colorPalette={isSelected ? name : "yellow"}
                color={isSelected ? "colorPalette.fg" : "colorPalette.contrast"}
                bg={
                  isSelected
                    ? "colorPalette.subtle"
                    : "colorPalette.contrast/10"
                }
                _hover={
                  isSelected ? undefined : { bg: "colorPalette.contrast/20" }
                }
              >
                <Heading as="span" size="3xl" color="inherit">
                  {count}
                </Heading>
                {t(`persons.show.medals.${name}`)}
              </Button>
            );
          })}
        </HStack>
      </Card.Body>
    </Card.Root>
  );
};

export default MedalSummaryCard;
