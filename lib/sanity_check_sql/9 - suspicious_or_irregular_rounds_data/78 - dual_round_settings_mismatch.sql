-- Regulation 9v3: Dual Rounds must have the same format, cutoff, and time limit.
WITH dual_round_settings AS (
  SELECT
    ce.competition_id,
    ce.event_id,
    ro.linked_round_id,
    ro.number,
    ro.format_id,
    COALESCE(ro.cutoff, 'none') AS cutoff,
    COALESCE(ro.time_limit, 'none') AS time_limit,
    COALESCE(ro.time_limit ->> '$.centiseconds', 'none') AS time_limit_centiseconds,
    -- "Cumulative for round 1" and "cumulative for round 2" are the same limit, so the round number is left out
    (
      SELECT COALESCE(GROUP_CONCAT(SUBSTRING_INDEX(cr.round_id, '-r', 1) ORDER BY SUBSTRING_INDEX(cr.round_id, '-r', 1)), 'none')
      FROM JSON_TABLE(ro.time_limit, '$.cumulativeRoundIds[*]' COLUMNS (round_id VARCHAR(255) PATH '$')) AS cr
    ) AS cumulative_event_ids
  FROM rounds AS ro
  INNER JOIN competition_events AS ce
  ON ce.id = ro.competition_event_id
  INNER JOIN competitions AS c
  ON c.id = ce.competition_id
  WHERE ro.linked_round_id IS NOT NULL
    AND c.announced_at IS NOT NULL
)
SELECT
  RIGHT(competition_id, 4) AS year,
  competition_id,
  event_id,
  linked_round_id,
  GROUP_CONCAT(format_id ORDER BY number SEPARATOR ' | ') AS formats,
  GROUP_CONCAT(cutoff ORDER BY number SEPARATOR ' | ') AS cutoffs,
  GROUP_CONCAT(time_limit ORDER BY number SEPARATOR ' | ') AS time_limits
FROM dual_round_settings
GROUP BY competition_id, event_id, linked_round_id
HAVING COUNT(DISTINCT format_id) > 1
  OR COUNT(DISTINCT cutoff) > 1
  OR COUNT(DISTINCT time_limit_centiseconds) > 1
  OR COUNT(DISTINCT cumulative_event_ids) > 1
ORDER BY year, competition_id, event_id;
