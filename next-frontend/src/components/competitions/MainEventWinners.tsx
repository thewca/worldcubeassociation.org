import { Text } from "@chakra-ui/react";
import { Trans } from "react-i18next/TransWithoutContext";
import type { TFunction } from "i18next";
import _ from "lodash";
import events from "@/lib/wca/data/events";
import formats from "@/lib/wca/data/formats";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import type { components } from "@/types/openapi";
import CompetitorLink from "./CompetitorLink";

type Podium = components["schemas"]["V1CompetitionPodium"];
type Result = components["schemas"]["V1RoundResult"];

function resultDescription(podium: Podium, result: Result, t: TFunction) {
  const event = events.byId[podium.event_id];
  const rankedByAverage = formats.byId[podium.format_id].sort_by === "average";
  const useAverage = rankedByAverage && result.average > 0;
  const value = useAverage ? result.average : result.best;
  const score = formatAttemptResult(value, podium.event_id);
  if (result.global_pos !== 1 && (!rankedByAverage || useAverage)) return score;

  const kind = useAverage
    ? podium.format_id === "a"
      ? "average"
      : "mean"
    : event.is_multiple_blindfolded
      ? "result"
      : "single";
  const unit = event.is_fewest_moves
    ? t("common.solve_time.unit_moves")
    : event.is_timed_event && !score.includes(":")
      ? t("common.solve_time.unit_seconds")
      : "";

  return t("competitions.competition_info.result_sentence", {
    a_win_by_word: t(`competitions.competition_info.${kind}`),
    result: unit ? `${score} ${unit}` : score,
  });
}

function Competitors({
  results,
  listFormat,
}: {
  results: Result[];
  listFormat: Intl.ListFormat;
}) {
  const byId = _.keyBy(results, "wca_id");
  const ids = _.sortBy(results, "name").map((result) => result.wca_id);
  return listFormat
    .formatToParts(ids)
    .map((part) =>
      part.type === "literal" ? (
        part.value
      ) : (
        <CompetitorLink
          key={part.value}
          name={byId[part.value].name}
          wcaId={part.value}
        />
      ),
    );
}

export default function MainEventWinners({
  eventId,
  podium,
  t,
  listFormat,
}: {
  eventId: string;
  podium?: Podium;
  t: TFunction;
  listFormat: Intl.ListFormat;
}) {
  const eventName = t(`events.${eventId}`);
  if (!podium?.results.length) {
    return (
      <Text>
        {t("competitions.competition_info.no_winner", {
          event_name: eventName,
        })}
      </Text>
    );
  }

  const places = _.groupBy(podium.results, "global_pos");
  const headToHead = podium.ranking_mode === "head_to_head";
  const placement = (
    results: Result[],
    role: "winner" | "first_runner_up" | "second_runner_up",
  ) => {
    const key = headToHead ? `h2h_${role}` : role;
    const resultKey = role === "winner" ? "result_sentence" : `${role}_result`;
    return (
      <Trans
        t={t}
        i18nKey={`competitions.competition_info.${key}`}
        values={{
          [role]: "<people/>",
          event_name: eventName,
          [resultKey]: headToHead
            ? ""
            : resultDescription(podium, results[0], t),
        }}
        components={{
          people: <Competitors results={results} listFormat={listFormat} />,
        }}
      />
    );
  };

  return (
    <Text>
      {placement(places[1], "winner")}
      {places[2] && (
        <>
          {" "}
          {placement(places[2], "first_runner_up")}
          {places[3] ? ` ${t("competitions.competition_info.and")}` : "."}
        </>
      )}
      {places[3] && <> {placement(places[3], "second_runner_up")}</>}
    </Text>
  );
}
