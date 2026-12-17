import { Table } from "@chakra-ui/react";
import {
  CompetitionCell,
  CountryCell,
  EventCell,
  PersonCell,
} from "@/components/results/ResultTableCells";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";
import { recordAttempts } from "@/lib/wca/results/attempts";
import { AttemptsCells } from "@/components/results/TableCells";

interface MixedRecordsRowProp {
  record: components["schemas"]["Record"];
  t: TFunction;
}

interface SeparateRecordsRowProp {
  record: components["schemas"]["Record"];
  t: TFunction;
}

interface HistoryRowProps {
  record: components["schemas"]["Record"];
  t: TFunction;
}

export function MixedRecordsRow({ record, t }: MixedRecordsRowProp) {
  const {
    definedAttempts: attempts,
    bestResultIndex,
    worstResultIndex,
  } = recordAttempts(record);

  return (
    <Table.Row>
      <Table.Cell>
        {t(`results.selector_elements.type_selector.${record.type}`)}
      </Table.Cell>
      <PersonCell personId={record.person_id} personName={record.person_name} />
      <Table.Cell textAlign="center">
        {formatAttemptResult(record.value, record.event_id)}
      </Table.Cell>
      <CountryCell countryId={record.country_id} filterable />
      <CompetitionCell
        competitionId={record.competition_id}
        competitionName={record.competition_name}
        competitionCountry={record.competition_country_id}
      />
      <AttemptsCells
        attempts={attempts}
        bestResultIndex={bestResultIndex}
        worstResultIndex={worstResultIndex}
        eventId={record.event_id}
      />
    </Table.Row>
  );
}

export function HistoryRow({ record, t }: HistoryRowProps) {
  const {
    definedAttempts: attempts,
    bestResultIndex,
    worstResultIndex,
  } = recordAttempts(record);

  const formattedValue = formatAttemptResult(record.value, record.event_id);

  return (
    <Table.Row>
      <Table.Cell>{record.start_date}</Table.Cell>
      <EventCell eventId={record.event_id} t={t} />
      <PersonCell personId={record.person_id} personName={record.person_name} />
      {record.type === "single" ? (
        <Table.Cell textAlign="center">{formattedValue}</Table.Cell>
      ) : (
        <Table.Cell />
      )}
      {record.type === "average" ? (
        <Table.Cell textAlign="center">{formattedValue}</Table.Cell>
      ) : (
        <Table.Cell />
      )}
      <CountryCell countryId={record.country_id} filterable />
      <CompetitionCell
        competitionId={record.competition_id}
        competitionName={record.competition_name}
        competitionCountry={record.competition_country_id}
      />
      <AttemptsCells
        attempts={attempts}
        bestResultIndex={bestResultIndex}
        worstResultIndex={worstResultIndex}
        eventId={record.event_id}
      />
    </Table.Row>
  );
}

export function SeparateRecordsRow({ record, t }: SeparateRecordsRowProp) {
  const {
    definedAttempts: attempts,
    bestResultIndex,
    worstResultIndex,
  } = recordAttempts(record);

  return (
    <Table.Row>
      <EventCell eventId={record.event_id} t={t} />
      <Table.Cell textAlign="center">
        {formatAttemptResult(record.value, record.event_id)}
      </Table.Cell>
      <PersonCell personId={record.person_id} personName={record.person_name} />
      <CountryCell countryId={record.country_id} filterable />
      <CompetitionCell
        competitionId={record.competition_id}
        competitionName={record.competition_name}
        competitionCountry={record.competition_country_id}
      />
      {/* Empty array so singles table share the same column layout as average */}
      <AttemptsCells
        attempts={record.type === "average" ? attempts : []}
        bestResultIndex={bestResultIndex}
        worstResultIndex={worstResultIndex}
        eventId={record.event_id}
        cellWidth="auto"
      />
    </Table.Row>
  );
}
