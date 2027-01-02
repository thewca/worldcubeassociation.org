-- Same logic as Competition#schedule_includes_rounds?, which only runs when a competition is confirmed.
-- 333fm and 333mbf schedule each attempt separately, so every attempt must be in the schedule.
-- Competitions before 2019 are skipped, like in Competition#schedule_must_match_rounds.
WITH attempt_numbers AS (
  SELECT 1 AS attempt_number
  UNION ALL
  SELECT 2
  UNION ALL
  SELECT 3
),
expected_activities AS (
  SELECT
    ce.competition_id,
    ce.event_id,
    r.number AS round_number,
    CASE
      WHEN ce.event_id IN ('333fm', '333mbf') THEN CONCAT(ce.event_id, '-r', r.number, '-a', an.attempt_number)
      ELSE CONCAT(ce.event_id, '-r', r.number)
    END AS activity_code
  FROM rounds AS r
  INNER JOIN competition_events AS ce
  ON ce.id = r.competition_event_id
  INNER JOIN competitions AS c
  ON c.id = ce.competition_id
  INNER JOIN formats AS f
  ON f.id = r.format_id
  INNER JOIN attempt_numbers AS an
  ON an.attempt_number <= f.expected_solve_count
    AND (ce.event_id IN ('333fm', '333mbf') OR an.attempt_number = 1)
  WHERE c.results_posted_at IS NOT NULL
    AND c.start_date > '2018-12-31'
),
scheduled_activities AS (
  SELECT DISTINCT
    cv.competition_id,
    sa.activity_code
  FROM schedule_activities AS sa
  INNER JOIN venue_rooms AS vr
  ON vr.id = sa.venue_room_id
  INNER JOIN competition_venues AS cv
  ON cv.id = vr.competition_venue_id
)
SELECT
  ea.competition_id,
  ea.event_id,
  ea.round_number,
  ea.activity_code AS missing_activity_code
FROM expected_activities AS ea
LEFT JOIN scheduled_activities AS sa
ON sa.competition_id = ea.competition_id
  AND sa.activity_code = ea.activity_code
WHERE sa.activity_code IS NULL
ORDER BY RIGHT(ea.competition_id, 4), ea.competition_id, ea.event_id, ea.round_number, ea.activity_code;
