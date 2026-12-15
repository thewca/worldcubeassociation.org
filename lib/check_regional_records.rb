# frozen_string_literal: true

module CheckRegionalRecords
  REGION_WORLD = '__World'
  LOOKUP_TABLE_NAME = 'regional_records_lookup'

  def self.add_to_lookup_table(competition_id = nil)
    quoted_competition_id = ActiveRecord::Base.connection.quote(competition_id)

    ActiveRecord::Base.connection.execute <<~SQL.squish
      INSERT INTO #{LOOKUP_TABLE_NAME}
      (result_id, person_id, country_id, continent_id, event_id, competition_end_date, schedule_end_date, competition_reg_year, best, average, is_4_pad)
      WITH schedule_end_dates AS (
        SELECT schedule_activities.round_id, MAX(DATE(CONVERT_TZ(schedule_activities.end_time, 'UTC', competition_venues.timezone_id))) AS schedule_end_date
        FROM schedule_activities
        INNER JOIN venue_rooms ON venue_rooms.id = schedule_activities.venue_room_id
        INNER JOIN competition_venues ON competition_venues.id = venue_rooms.competition_venue_id
        #{"WHERE competition_venues.competition_id = #{quoted_competition_id}" if competition_id.present?}
        GROUP BY schedule_activities.round_id
      )
      SELECT results.id, results.person_id, results.country_id, countries.continent_id, results.event_id, competitions.end_date, schedule_end_dates.schedule_end_date, YEAR(competitions.start_date), results.best, results.average, competitions.is_4_pad
      FROM results
      INNER JOIN competitions ON results.competition_id = competitions.id
      INNER JOIN countries ON results.country_id = countries.id
      LEFT JOIN schedule_end_dates ON schedule_end_dates.round_id = results.round_id
      #{"WHERE results.competition_id = #{quoted_competition_id}" if competition_id.present?}
      ON DUPLICATE KEY UPDATE
        person_id = results.person_id,
        country_id = results.country_id,
        continent_id = countries.continent_id,
        event_id = results.event_id,
        competition_end_date = competitions.end_date,
        schedule_end_date = schedule_end_dates.schedule_end_date,
        competition_reg_year = YEAR(competitions.start_date),
        best = results.best,
        average = results.average,
        is_4_pad = competitions.is_4_pad
    SQL
  end

  def self.compute_record_marker(regional_records, result, wca_value)
    computed_marker = nil

    # Check all of the regional_records that have been iterated until now and update if you find a better result
    # Note that equalling a record is enough, hence <= instead of <
    if !regional_records.key?(result.country_id) || wca_value <= regional_records[result.country_id]
      computed_marker = 'NR'
      regional_records[result.country_id] = wca_value

      if !regional_records.key?(result.continent_id) || wca_value <= regional_records[result.continent_id]
        continental_record_name = result.continent.record_name
        computed_marker = continental_record_name

        regional_records[result.continent_id] = wca_value

        if !regional_records.key?(REGION_WORLD) || wca_value <= regional_records[REGION_WORLD]
          computed_marker = 'WR'
          regional_records[REGION_WORLD] = wca_value
        end
      end
    end

    [computed_marker, regional_records]
  end

  def self.confirm_records(confirmed_records, pending_competitions, next_start_date)
    still_pending = []

    pending_competitions.each do |cache|
      competition = cache[:competition]
      tentative_records = cache[:tentative_records]

      # We can "commit" the records to the confirmed_records storage
      # only if the next competition's start date is STRICTLY greater than the pending competition's end_date.
      # If the next start_date is equal to (as in "greater than or equal to") the pending competition's end_date,
      # there might be an overlap where the next competition started in the morning but the old competition set a record in the evening.
      if next_start_date > competition.end_date
        tentative_records.each do |region, record|
          confirmed_records[region] = record if !confirmed_records.key?(region) || record < confirmed_records[region]
        end
      else
        still_pending.push(cache)
      end
    end

    [confirmed_records, still_pending]
  end

  def self.relevant_result?(event_id, competition_id, result, computed_marker, stored_marker)
    if event_id.present? && competition_id.present?
      result.event_id == event_id && result.competition_id == competition_id
    elsif event_id.present?
      result.event_id == event_id
    elsif competition_id.present?
      result.competition_id == competition_id
    else
      # If there is neither a specific event nor a specific competition, only show results when
      # the stored label and the computed label disagree. Otherwise, the result set would be _huge_
      computed_marker != stored_marker
    end
  end

  def self.load_ordered_results(event_id, competition_id, value_column, regional_record_marker)
    results_scope = Result

    results_scope = results_scope.where(competition_id: competition_id) if competition_id.present?
    results_scope = results_scope.where(event_id: event_id) if event_id.present?

    quoted_value_column = ActiveRecord::Base.connection.quote_column_name(value_column)

    marked_records = results_scope.includes(:competition)
                                  .where.not(regional_record_marker => '')

    minimum_result_candidates = results_scope.select("event_id, competition_id, round_type_id, country_id, MIN(#{quoted_value_column}) AS `value`")
                                             .where.not(value_column => ..0)
                                             .group("event_id, competition_id, round_type_id, country_id")

    # Deliberately NOT using `results_scope` here, because the necessary event/competition filtering is
    # implicitly included via the `minimum_result_candidate` view (and doubling up would make the query much slower!)
    minimum_results = Result.includes(:competition)
                            .from("results, (#{minimum_result_candidates.to_sql}) AS `helper`")
                            .where("results.event_id = helper.event_id")
                            .where("results.competition_id = helper.competition_id")
                            .where("results.round_type_id = helper.round_type_id")
                            .where("results.country_id = helper.country_id")
                            .where("results.#{quoted_value_column} = helper.`value`")

    (marked_records + minimum_results).uniq(&:id)
      .sort_by do |r|
        [
          # Ordering by Event rank is cosmetic
          r.event.rank,
          # Ordering by Competition start date is the most important criterion for temporal order of results
          r.competition.start_date,
          # Ordering by competition ID makes sure that all rounds of one competition (see immediately below) stay together
          r.competition_id,
          # Ordering by Round Type rank is crucial because it encodes information about the order of rounds
          #   (e.g. Final has a higher rank than First Round, which is exactly what we want)
          r.round_type.rank,
          # Lastly, order the results by result value within a round because we compute records eagerly
          r.send(value_column),
        ]
    end
  end

  SOLUTION_TYPES = [[:best, 'single'], [:average, 'average']].freeze

  # A WR is also a CR and an NR, and a CR is also an NR, so each marker gets a row for every scope up to its own
  def self.sync_regional_records(result_ids = nil)
    return if result_ids == []

    RegionalRecord.transaction do
      (result_ids.nil? ? RegionalRecord : RegionalRecord.where(result_id: result_ids)).delete_all

      connection = ActiveRecord::Base.connection

      SOLUTION_TYPES.each do |value_column, value_name|
        value_column_name = connection.quote_column_name(value_column)
        marker_column_name = connection.quote_column_name("regional_#{value_name}_record")

        connection.execute ActiveRecord::Base.sanitize_sql_array([<<~SQL.squish, { value_name: value_name, result_ids: result_ids, **RegionalRecord.record_scopes.symbolize_keys }])
          INSERT INTO regional_records
          (record_type, result_id, value, event_id, country_id, continent_id, record_date, record_scope, created_at, updated_at)
          SELECT :value_name, results.id, lookup.#{value_column_name}, lookup.event_id, lookup.country_id, lookup.continent_id,
            COALESCE(lookup.schedule_end_date, lookup.competition_end_date),
            scopes.record_scope, NOW(), NOW()
          FROM results
          INNER JOIN #{LOOKUP_TABLE_NAME} AS lookup ON lookup.result_id = results.id
          INNER JOIN (SELECT :national AS record_scope UNION ALL SELECT :continental UNION ALL SELECT :world) AS scopes
            ON scopes.record_scope <= CASE results.#{marker_column_name}
              WHEN 'WR' THEN :world
              WHEN 'NR' THEN :national
              ELSE :continental
            END
          WHERE results.#{marker_column_name} <> '' #{'AND results.id IN (:result_ids)' unless result_ids.nil?}
        SQL
      end
    end
  end

  def self.check_records(event_id = nil, competition_id = nil)
    SOLUTION_TYPES.to_h do |value_column, value_name|
      # some helper symbols for further down
      regional_record_symbol = :"regional_#{value_name}_record"
      value_solve_symbol = :"#{value_column}_solve"

      base_records = {}

      if competition_id.present?
        model_comp = Competition.find(competition_id)
        event_filter = event_id || model_comp.event_ids

        previous_min_results = Result.select("event_id, country_id, MIN(#{ActiveRecord::Base.connection.quote_column_name(value_column)}) AS `value`")
                                     .from("#{LOOKUP_TABLE_NAME} AS results")
                                     .where.not(value_column => ..0)
                                     .where(competition_end_date: ...model_comp.start_date)
                                     .where(event_id: event_filter)
                                     .group(:event_id, :country_id)

        previous_min_results.each do |r|
          event_records = base_records[r.event_id] || {}

          _, event_records = self.compute_record_marker(event_records, r, r.value)
          base_records[r.event_id] = event_records
        end
      end

      # Need to keep track of when we switch competitions
      current_event = nil
      current_competition = nil

      confirmed_records = {}
      tentative_records = {}

      # We're not allowed to directly write back to `records_registry` for competitions that happen on the same weekend
      pending_competitions = []

      check_results = self.load_ordered_results(event_id, competition_id, value_column, regional_record_symbol)
                          .filter_map do |r|
                            value_solve = r.send(value_solve_symbol)

                            # Skip DNF, DNS, invalid Multi attempts
                            next if value_solve.incomplete?

                            if r.event_id != current_event&.id
                              # make sure that we have a (dummy) base record set even when no competition was selected
                              base_records[r.event_id] ||= {}

                              confirmed_records = base_records[r.event_id].deep_dup

                              current_competition = nil
                              pending_competitions = []

                              current_event = r.event
                            end

                            if r.competition_id != current_competition&.id
                              # this entire merging behavior can be removed once we're able to order results among competitions
                              if current_competition.present?
                                pending_competitions.push({
                                                            competition: current_competition,
                                                            tentative_records: tentative_records,
                                                          })
                              end

                              confirmed_records, pending_competitions = self.confirm_records(
                                confirmed_records,
                                pending_competitions,
                                r.competition.start_date,
                              )

                              tentative_records = confirmed_records.deep_dup

                              current_competition = r.competition
                            end

                            stored_marker = r.send(regional_record_symbol)
                            computed_marker, tentative_records = self.compute_record_marker(tentative_records, r, value_solve.wca_value)

                            # Nothing to see here. Go on.
                            next unless computed_marker.present? || stored_marker.present?
                            next unless self.relevant_result?(event_id, competition_id, r, computed_marker, stored_marker)

                            {
                              computed_marker: computed_marker,
                              competition: r.competition,
                              result: r,
                            }
      end

      [value_column, check_results]
    end
  end
end
