-- Regulation 9l: each round must be completed before the next round of the same event starts.
-- Rounds of the same Dual Round may overlap each other (Regulation 9l2), so they share a position,
-- but every one of them must still be completed before the round after the Dual Round starts.
WITH linked_round_starts AS (
  SELECT
    r.id AS round_id,
    r.competition_event_id,
    r.number AS round_number,
    CASE
      WHEN r.linked_round_id = LAG(r.linked_round_id) OVER (PARTITION BY r.competition_event_id ORDER BY r.number) THEN 0
      ELSE 1
    END AS starts_new_position
  FROM rounds AS r
  INNER JOIN competition_events AS ce
  ON ce.id = r.competition_event_id
  INNER JOIN competitions AS c
  ON c.id = ce.competition_id
  WHERE c.announced_at IS NOT NULL
    AND c.cancelled_at IS NULL
),
round_positions AS (
  SELECT
    round_id,
    competition_event_id,
    round_number,
    SUM(starts_new_position) OVER (PARTITION BY competition_event_id ORDER BY round_number) AS position_in_event
  FROM linked_round_starts
),
round_schedules AS (
  SELECT
    sa.round_id,
    MIN(sa.start_time) AS start_time_utc,
    MAX(sa.end_time) AS end_time_utc
  FROM schedule_activities AS sa
  INNER JOIN round_positions AS rp
  ON rp.round_id = sa.round_id
  WHERE sa.parent_activity_id IS NULL
  GROUP BY sa.round_id
)
SELECT
  ce.competition_id,
  ce.event_id,
  previous_round.round_number,
  previous_round_schedule.end_time_utc AS round_end_time_utc,
  next_round.round_number AS next_round_number,
  next_round_schedule.start_time_utc AS next_round_start_time_utc
FROM round_positions AS previous_round
INNER JOIN round_positions AS next_round
ON next_round.competition_event_id = previous_round.competition_event_id
  AND next_round.position_in_event = previous_round.position_in_event + 1
INNER JOIN round_schedules AS previous_round_schedule
ON previous_round_schedule.round_id = previous_round.round_id
INNER JOIN round_schedules AS next_round_schedule
ON next_round_schedule.round_id = next_round.round_id
INNER JOIN competition_events AS ce
ON ce.id = previous_round.competition_event_id
WHERE next_round_schedule.start_time_utc < previous_round_schedule.end_time_utc
ORDER BY RIGHT(ce.competition_id, 4), ce.competition_id, ce.event_id, previous_round.round_number, next_round.round_number;
