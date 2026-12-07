import { HStack, Icon, LinkOverlay, Table } from "@chakra-ui/react";
import { route } from "nextjs-routes";
import { TFunction } from "i18next";
import { LuExternalLink, LuGlobe } from "react-icons/lu";
import WcaFlag from "@/components/WcaFlag";
import { countryName } from "@/components/CountryMap";
import { formatDateRange } from "@/lib/dates/format";
import type { LiveCompetition } from "@/lib/wca/live/liveCompetition";

const locationLabel = (competition: LiveCompetition, t: TFunction) =>
  [
    competition.city,
    competition.country_iso2 && countryName(competition.country_iso2, t),
  ]
    .filter(Boolean)
    .join(", ");

export default function LiveCompetitionsTable({
  competitions,
  t,
  lng,
}: {
  competitions: LiveCompetition[];
  t: TFunction;
  lng: string;
}) {
  return (
    <Table.ScrollArea>
      <Table.Root size="sm" variant="competitions">
        <Table.Body>
          {competitions.map((competition) => (
            <Table.Row key={competition.id} position="relative">
              <Table.Cell whiteSpace="normal" width="full">
                <HStack gap="2">
                  {competition.country_iso2 ? (
                    <WcaFlag
                      code={competition.country_iso2}
                      size="lg"
                      flexShrink="0"
                    />
                  ) : (
                    <Icon size="lg" flexShrink="0" asChild>
                      <LuGlobe />
                    </Icon>
                  )}
                  {competition.externalHref ? (
                    <LinkOverlay
                      href={competition.externalHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      textStyle="hyperlink"
                      focusVisibleRing="outside"
                    >
                      {competition.name}
                      <Icon size="xs" ms="1.5" asChild>
                        <LuExternalLink />
                      </Icon>
                    </LinkOverlay>
                  ) : (
                    <LinkOverlay
                      href={route({
                        pathname: "/competitions/[competitionId]/live",
                        query: { competitionId: competition.id },
                      })}
                      textStyle="hyperlink"
                      focusVisibleRing="outside"
                    >
                      {competition.name}
                    </LinkOverlay>
                  )}
                </HStack>
              </Table.Cell>
              <Table.Cell>
                {formatDateRange(
                  competition.start_date,
                  competition.end_date,
                  lng,
                )}
              </Table.Cell>
              <Table.Cell hideBelow="md">
                {locationLabel(competition, t)}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
