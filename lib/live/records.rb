# frozen_string_literal: true

module Live
  # Like CheckRegionalRecords, a result only takes a record away from results in its own round.
  # Records from earlier rounds or other competitions stay, even if they are beaten later.
  module Records
    # Ordered from narrowest to widest, because a record of a wider scope is always also a record of every narrower one
    SCOPE_REGION_COLUMNS = {
      national: :country_id,
      continental: :continent_id,
      world: nil,
    }.freeze

    def self.recompute(round)
      live_results = round.live_results.includes(registration: :user).to_a
      LiveRecord.where(live_result_id: live_results.pluck(:id)).delete_all

      live_records = ResultUpdater::VALUE_COLUMN.flat_map do |record_type, value_column|
        compute_live_records(round, live_results, record_type, value_column)
      end

      LiveRecord.insert_all!(live_records) if live_records.any?

      update_record_tags(round, live_results, live_records)
    end

    def self.compute_live_records(round, live_results, record_type, value_column)
      candidates = live_results.filter { it.public_send(value_column).positive? }
      regions_by_result = candidates.index_with { region_of(it) }

      qualifying_by_scope = SCOPE_REGION_COLUMNS.to_h do |scope, region_column|
        best_in_round = candidates.group_by { regions_by_result[it][region_column] }
                                  .transform_values { |results| results.map { it.public_send(value_column) }.min }
        standing_records = standing_records_by_region(round, record_type, scope, region_column)

        qualifying = candidates.filter do |live_result|
          value = live_result.public_send(value_column)
          region = regions_by_result[live_result][region_column]
          standing_record = standing_records[region]

          value == best_in_round[region] && (standing_record.nil? || value <= standing_record)
        end

        [scope, qualifying]
      end

      candidates.flat_map do |live_result|
        SCOPE_REGION_COLUMNS.keys
                            .take_while { qualifying_by_scope[it].include?(live_result) }
                            .map do |scope|
                              {
                                live_result_id: live_result.id,
                                record_type: record_type.to_s,
                                record_scope: LiveRecord.record_scopes[scope],
                                value: live_result.public_send(value_column),
                                event_id: round.event_id,
                                **regions_by_result[live_result],
                              }
                            end
      end
    end

    def self.region_of(live_result)
      country = live_result.registration.user.country
      { country_id: country.id, continent_id: country.continent_id }
    end

    # Live records of this round and later rounds of the same event happened after the results we're looking at
    def self.standing_records_by_region(round, record_type, scope, region_column)
      later_round_results = LiveResult.where(round: round.competition_event.rounds.where(number: round.number..))

      [
        RegionalRecord.where(event_id: round.event_id, record_type: record_type),
        LiveRecord.where(event_id: round.event_id, record_type: record_type).where.not(live_result: later_round_results),
      ].map { best_value_by_region(it.where(record_scope: scope), region_column) }
       .reduce { |regional, live| regional.merge(live) { |_, regional_value, live_value| [regional_value, live_value].compact.min } }
    end

    def self.best_value_by_region(records, region_column)
      return { nil => records.minimum(:value) } if region_column.nil?

      records.group(region_column).minimum(:value)
    end

    def self.update_record_tags(round, live_results, live_records)
      markers_by_result_and_type = live_records.group_by { [it[:live_result_id], it[:record_type]] }
                                               .transform_values { |records| marker_for(records.max_by { it[:record_scope] }) }
      previous_round_ids = round.competition_event.rounds.where(number: ...round.number).ids

      live_results.each do |live_result|
        ResultUpdater::VALUE_COLUMN.each do |record_type, value_column|
          tag_column = "#{record_type}_record_tag"
          current_tag = live_result.public_send(tag_column)
          record_marker = markers_by_result_and_type[[live_result.id, record_type.to_s]]

          next if record_marker == current_tag

          if record_marker.present?
            live_result.update!(tag_column => record_marker)
          elsif ResultUpdater.record_marker?(current_tag)
            pr_tag = ResultUpdater.compute_pr(live_result, live_result.public_send(value_column), live_result.registration.person, record_type, previous_round_ids)
            live_result.update!(tag_column => pr_tag)
          end
        end
      end
    end

    def self.marker_for(live_record)
      case LiveRecord.record_scopes.key(live_record[:record_scope]).to_sym
      when :world then "WR"
      when :continental then Continent.c_find(live_record[:continent_id]).record_name
      when :national then "NR"
      end
    end
  end
end
