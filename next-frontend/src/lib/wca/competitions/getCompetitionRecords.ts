import { cacheLife } from "next/cache";
import _ from "lodash";
import continents from "@/lib/wca/data/continents";
import { components } from "@/types/openapi";
import { getCompetitionResults } from "./getCompetitionResults";

const recordCodes = [
  "WR",
  ...continents.real.map((continent) => continent.recordName),
];

function competitionRecords(
  rounds: components["schemas"]["V1CompetitionRound"][],
) {
  const records = rounds.flatMap(({ event_id, results }) =>
    results.flatMap((result) => {
      const {
        id,
        name,
        wca_id,
        regional_single_record,
        regional_average_record,
      } = result;
      if (!regional_single_record && !regional_average_record) return [];
      return [
        { code: regional_single_record, type: "single", value: result.best },
        {
          code: regional_average_record,
          type: "average",
          value: result.average,
        },
      ].flatMap(({ code, type, value }) =>
        code && recordCodes.includes(code)
          ? [{ id, name, wca_id, event_id, code, type, value }]
          : [],
      );
    }),
  );

  const byCode = _.groupBy(records, "code");
  return recordCodes
    .filter((code) => byCode[code])
    .map((code) => {
      const people = Object.values(_.groupBy(byCode[code], "wca_id"));
      const byName = _.groupBy(people, (results) => results[0].name);
      return {
        code,
        holders: _.sortBy(people, (results) => results[0].name).map(
          (results) => {
            const { name, wca_id } = results[0];
            return {
              name: byName[name].length > 1 ? `${name} (${wca_id})` : name,
              wcaId: wca_id,
              results,
            };
          },
        ),
      };
    });
}

export async function getCompetitionRecords(competitionId: string) {
  "use cache: remote";
  cacheLife("hours");

  // Cache only the highlights, since a large competition can have thousands of results.
  const { data, response } = await getCompetitionResults(competitionId);
  return data ? { data: competitionRecords(data) } : { response };
}
