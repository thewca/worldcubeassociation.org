# frozen_string_literal: true

module Live
  module Advancing
    def self.recompute_advancing(advancement_source, can_update_advancing: true)
      results_with_potential = advancement_source.advancement_results.reject(&:locked?).sort_by(&:potential_solve_time)

      advancement_determining_condition = if advancement_source.final_round?
                                            Live::Advancing.podium_condition(advancement_source.ranking_format)
                                          else
                                            advancement_source.target_participation_condition
                                          end

      advancing_ids = advancement_determining_condition.apply(results_with_potential).pluck(:registration_id)
      max_advancing = advancement_determining_condition.max_qualifying(results_with_potential)
      eliminated_ids = results_with_potential.select { !it.best.positive? && it.complete? }.pluck(:registration_id)

      questionable_condition = "global_pos <= :max_advancing"
      questionable_condition += " AND registration_id NOT IN (:eliminated_ids)" if eliminated_ids.any?
      binds = { advancing_ids: advancing_ids, max_advancing: max_advancing, eliminated_ids: eliminated_ids }

      results_to_update = advancement_source.live_results.globally_ranked.not_locked

      if can_update_advancing && advancing_ids.any?
        results_to_update.update_all(
          ["advancing = (registration_id IN (:advancing_ids)), advancing_questionable = (#{questionable_condition})", binds],
        )
      else
        results_to_update.update_all(
          ["advancing = FALSE, advancing_questionable = (#{questionable_condition})", binds],
        )
      end
    end

    # DNF and DNS are equally worst results (Regulations 9f7 and 9f15), so rankings flatten
    # every invalid value onto one sort key instead of ordering them by their raw codes.
    def self.ranking_value_sql(column)
      "GREATEST(#{column}, #{SolveTime::SKIPPED_VALUE})"
    end

    def self.recompute_local_pos_query(format, round_id, set_global_pos:)
      rank_by = ActiveRecord::Base.connection.quote_column_name(format.rank_by_column)
      # We only want to decide ties by single in events decided by average
      secondary_rank_by = ActiveRecord::Base.connection.quote_column_name(format.secondary_rank_by_column) if format.secondary_rank_by_column
      # The following query uses an `ORDER BY best <= 0, best ASC` trick. The idea is:
      #   1. The first part of the `ORDER BY` evaluates to a boolean. Booleans are just
      #     `TINYINT` in MySQL with TRUE=1 and FALSE=0, so that FALSE < TRUE.
      #     This means that valid attempts where `best <= 0` is FALSE come first, and
      #     invalid attempts where `best <= 0` is TRUE come last.
      #   2. The attempts are then sorted among themselves using their normal numeric value.
      #     This works in particular because sorting in MySQL is stable, i.e. the sorting
      #     based on the second part won't destroy the order established by the first part.
      #     Invalid values are flattened by `ranking_value_sql` first, so that DNF and DNS tie.

      # For average-ranked formats, within the invalid-average group we further separate results
      # by whether their best single is also invalid (all DNF/DNS), pushing those to the very bottom.
      # Then sort by best single so e.g. incomplete (average=0, best=39) ranks above DNF mean
      # (average=-1, best=40), and both rank above all-DNF (average=-1, best=-1).
      order_clause = if secondary_rank_by
                       primary_sort = "IF(#{rank_by} > 0, #{rank_by}, #{ranking_value_sql(secondary_rank_by)})"
                       "#{rank_by} <= 0, #{secondary_rank_by} <= 0, #{primary_sort} ASC, #{ranking_value_sql(secondary_rank_by)} ASC"
                     else
                       "#{rank_by} <= 0, #{ranking_value_sql(rank_by)} ASC"
                     end

      <<~SQL.squish
        UPDATE live_results r
        LEFT JOIN (
            SELECT id,
                   RANK() OVER (
                       ORDER BY #{order_clause}
                   ) AS `rank`
            FROM live_results
            WHERE round_id = #{round_id} AND best != 0
        ) ranked
        ON r.id = ranked.id
        SET r.local_pos = ranked.rank#{', r.global_pos = ranked.rank' if set_global_pos}
        WHERE r.round_id = #{round_id};
      SQL
    end

    def self.recompute_global_pos_query(format, linked_round, person_key, table)
      rank_by = format.rank_by_column
      secondary_rank_by = format.secondary_rank_by_column
      round_ids = linked_round.round_ids.join(",")

      secondary_rank_sql = secondary_rank_by ? ", person_best.#{secondary_rank_by} <= 0, #{ranking_value_sql("person_best.#{secondary_rank_by}")} ASC" : ""
      secondary_rank_inner_sql = secondary_rank_by ? ", t.#{secondary_rank_by} <= 0, #{ranking_value_sql("t.#{secondary_rank_by}")} ASC" : ""

      # Similar to the query that recomputes local_pos, but
      # at first it computes the best result of a person over all linked rounds
      # by using the same ORDER BY <=0 trick
      <<~SQL.squish
        UPDATE #{table} r
        LEFT JOIN
          (SELECT #{person_key},
                  RANK() OVER (ORDER BY person_best.#{rank_by} <= 0,
                               #{ranking_value_sql("person_best.#{rank_by}")} ASC #{secondary_rank_sql}) AS ranking
           FROM
             (SELECT *
              FROM
                (SELECT t.*,
                        ROW_NUMBER() OVER (PARTITION BY t.#{person_key}
                                           ORDER BY (t.#{rank_by} <= 0) ASC,
                                           #{ranking_value_sql("t.#{rank_by}")} ASC #{secondary_rank_inner_sql}) AS rownum
                 FROM #{table} t
                 WHERE t.round_id IN (#{round_ids})
                   AND t.best != 0) x
              WHERE rownum = 1) AS person_best) ranked ON r.#{person_key} = ranked.#{person_key}
        SET r.global_pos = ranked.ranking
        WHERE r.round_id IN (#{round_ids});
      SQL
    end

    def self.podium_condition(format)
      ResultConditions::Ranking.new(scope: format.sort_by, value: 3)
    end
  end
end
