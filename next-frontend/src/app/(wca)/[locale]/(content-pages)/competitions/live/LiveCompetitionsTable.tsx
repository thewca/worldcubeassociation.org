import { LinkOverlay, Table } from "@chakra-ui/react";
import { TFunction } from "i18next";
import LiveCompetitionLink from "./LiveCompetitionLink";
import { countryName } from "@/components/CountryMap";
import { formatDateRange } from "@/lib/dates/format";
import { components } from "@/types/openapi";

type LiveCompetition = components["schemas"]["CompetitionIndex"];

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
    <Table.ScrollArea maxH="xs">
      <Table.Root size="sm" variant="competitions">
        <Table.Body>
          {competitions.map((competition) => (
            <Table.Row key={competition.id} position="relative">
              <Table.Cell whiteSpace="normal" width="full">
                <LinkOverlay
                  asChild
                  textStyle="hyperlink"
                  focusVisibleRing="outside"
                >
                  <LiveCompetitionLink
                    competition={competition}
                    flagSize="lg"
                  />
                </LinkOverlay>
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
