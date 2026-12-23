import { Badge, BadgeProps, Box, Float, Table } from "@chakra-ui/react";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import _ from "lodash";
import type { ReactNode } from "react";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";

/**
 * Which ranking a table is listing: the results of one round, or the final standing a competitor
 * reached. They only differ for a Dual Round, where a competitor holds a result in each round but
 * is ranked once between them.
 */
type RankingVariant = "round" | "standings";

const PODIUM_PALETTES: Record<number, string> = {
  1: "gold",
  2: "silver",
  3: "bronze",
};

// The medal colour a place earns, if the round hands out medals at all.
export function podiumPalette(pos: number, isFinal: boolean) {
  return isFinal ? PODIUM_PALETTES[pos] : undefined;
}

export function PositionCell({
  result,
  rankingMode,
  variant = "round",
  rowSpan,
  medalPalette,
}: {
  result: Pick<components["schemas"]["V1RoundResult"], "pos" | "global_pos">;
  rankingMode: components["schemas"]["RankingMode"];
  variant?: RankingVariant;
  rowSpan?: number;
  medalPalette?: string;
}) {
  // A standings row is already merged across the Dual Round, keeping only the competitor's better
  // result, so the position within whichever round that came from would be meaningless here.
  if (variant === "standings") {
    return <Table.Cell rowSpan={rowSpan}>{result.global_pos}</Table.Cell>;
  }

  if (rankingMode !== "linked_round") {
    return (
      <Table.Cell
        rowSpan={rowSpan}
        colorPalette={medalPalette}
        color={medalPalette && "colorPalette.fg"}
        fontWeight={medalPalette && "bold"}
      >
        {result.pos}
      </Table.Cell>
    );
  }

  return (
    <Table.Cell rowSpan={rowSpan}>
      {result.pos} ({result.global_pos})
    </Table.Cell>
  );
}

export function RoundNameCell({
  roundTypeId,
  rankingMode,
  t,
}: {
  roundTypeId: string;
  rankingMode: components["schemas"]["RankingMode"];
  t: TFunction;
}) {
  const roundName = t(`rounds.${roundTypeId}.name`);

  return (
    <Table.Cell>
      {rankingMode === "linked_round"
        ? `${roundName} (${t("persons.show.dual")})`
        : roundName}
    </Table.Cell>
  );
}

const recordTagBadge = (tag?: string | null) => {
  switch (tag) {
    case "WR": {
      return { color: "red", label: "WR" };
    }
    case "AfR":
    case "AsR":
    case "ER":
    case "NAR":
    case "OcR":
    case "SAR": {
      return { color: "yellow", label: "CR" };
    }
    case "NR": {
      return { color: "green", label: "NR" };
    }
    case "PR": {
      return { color: "blue", label: "PR" };
    }
    default: {
      return null;
    }
  }
};

// Width reserved at the end of the value for the floating badge: `Float` is
// absolutely positioned and contributes no width of its own, so without it the
// badge overlaps whatever sits in the next column.
const RECORD_TAG_SLOT = "7";

type RecordTagBadge = NonNullable<ReturnType<typeof recordTagBadge>>;

function RecordBadge({
  badge,
  ...props
}: { badge: RecordTagBadge } & BadgeProps) {
  return (
    <Badge
      size="xs"
      variant="solid"
      colorPalette={badge.color}
      minHeight="3.5"
      {...props}
    >
      {badge.label}
    </Badge>
  );
}

export function RecordTag({ recordTag }: { recordTag: string }) {
  const badge = recordTagBadge(recordTag);

  return badge && <RecordBadge badge={badge} size="sm" />;
}

// Renders the record badge as a superscript floating off the top-right corner
// of its content, without overflowing the surrounding text's line box.
export function WithRecordTag({
  recordTag,
  hanging = false,
  centered = false,
  children,
}: {
  recordTag?: string | null;
  // Hang the badge past the end of the value instead of reserving space for
  //   it, so tagged and untagged values stay aligned. The badge then sits in
  //   the cell padding, which must be wide enough for it.
  hanging?: boolean;
  // For a centred value: reserve the badge's space on both sides, so the value
  //   stays in the middle of the cell, level with untagged values in the column.
  centered?: boolean;
  children: ReactNode;
}) {
  const badge = recordTagBadge(recordTag);

  if (!badge) return children;

  const positionedBadge = hanging ? (
    <RecordBadge
      badge={badge}
      position="absolute"
      insetInlineStart="full"
      top="-1.5"
      marginStart="0.5"
      paddingInline="0.5"
    />
  ) : (
    <Float placement="top-end" offsetX="3.5" offsetY="1">
      <RecordBadge badge={badge} />
    </Float>
  );

  return (
    <Box
      as="span"
      position="relative"
      display={hanging ? undefined : "inline-block"}
      paddingStart={centered ? RECORD_TAG_SLOT : undefined}
      paddingEnd={hanging ? undefined : RECORD_TAG_SLOT}
    >
      {children}
      {positionedBadge}
    </Box>
  );
}

// Every Solves column holds five attempts, the most any format has, so the times of a
//   Mean of 3 line up with the first three of an Average of 5 and leave the rest blank.
export const ATTEMPT_COLUMN_COUNT = 5;

interface AttemptsCellProps {
  attempts: number[];
  bestResultIndex: number;
  worstResultIndex: number;
  eventId: string;
  // Only head-to-head tables need more, when a set holds more than five attempts.
  attemptCount?: number;
  // Splits the remaining width evenly between the attempts in fixed-layout tables. Auto-layout
  //   tables should pass "auto": five 20% cells claim the whole table and squeeze the other columns.
  cellWidth?: Table.CellProps["width"];
}

export function AttemptsCells({
  attempts,
  bestResultIndex,
  worstResultIndex,
  eventId,
  attemptCount = ATTEMPT_COLUMN_COUNT,
  cellWidth = "1/5",
}: AttemptsCellProps) {
  return _.times(attemptCount).map((a) => {
    const attempt = attempts[a];
    const key = `attempt-${attempt}-${a}`;

    if (!attempt) return <Table.Cell key={key} width={cellWidth} />;

    const formatted = formatAttemptResult(attempt, eventId);
    const isBracketed =
      attempts.filter(Boolean).length === 5 &&
      (a === bestResultIndex || a === worstResultIndex);

    return (
      // One Cell per Solve of an Average. The exact same result may occur multiple times
      //   in the same average (think FMC), so we use the iteration index as key.
      //   Record badges belong to the single and average columns, never to a solve.
      <Table.Cell key={key} textAlign="end" width={cellWidth}>
        {isBracketed ? `(${formatted})` : formatted}
        {/* An unbracketed time ends with an invisible ")", so its last digit lines
                up with the last digit of a bracketed time in the same column. */}
        {!isBracketed && (
          <Box as="span" visibility="hidden" aria-hidden>
            )
          </Box>
        )}
      </Table.Cell>
    );
  });
}

// Mirrors the old Rails `pb_type_class_for_result`: a result that was a personal
// best at the time it was achieved is coloured, upgraded to the record's own
// colour when it was also a regional record.
export function personalBestColor(regionalRecord?: string | null) {
  switch (regionalRecord) {
    case "WR":
      return "recordMarkers.world";
    case "NR":
      return "recordMarkers.national";
    case "":
    case null:
    case undefined:
      return "recordMarkers.personal";
    default:
      return "recordMarkers.continental";
  }
}
