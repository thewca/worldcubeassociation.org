# frozen_string_literal: true

module Live
  # Decides which live results of a round hold a regional record, and tags them with the record marker.
  #
  # A result holds the record of its region (its country, its continent or the world) when both are true:
  # - no other result of its round is better in that region (equal values share the record)
  # - it is at least as good as the standing record of that region: the best of the official records and of the
  #   live records set in earlier rounds of the same event
  module Records
    REGION_COLUMN_BY_SCOPE = {
      national: :country_id,
      continental: :continent_id,
      # The whole world is one region
      world: nil,
    }.with_indifferent_access.freeze

    # Any changed result can take a record from or give a record to any other result of the round,
    # so the records of the whole round are recomputed from scratch instead of patched.
    def self.recompute(round)
      LiveRecord.where(live_result: round.live_results).delete_all

      live_results = round.live_results.includes(registration: :user)
      standing_records = standing_records_by_type_and_scope(round)

      live_records = ResultUpdater::VALUE_COLUMN.flat_map do |record_type, value_column|
        compute_live_records(round, live_results, record_type, value_column, standing_records)
      end

      LiveRecord.insert_all!(live_records) if live_records.any?

      update_record_tags(round, live_results, live_records)
    end

    def self.compute_live_records(round, live_results, record_type, value_column, standing_records_by_type_and_scope)
      candidates = live_results.filter { it.public_send(value_column).positive? }
      regions_by_result = candidates.index_with { region_of(it) }

      qualifying_by_scope = LiveRecord.record_scopes.keys.index_with do |scope|
        region_column = REGION_COLUMN_BY_SCOPE[scope]
        best_in_round = candidates.group_by { regions_by_result[it][region_column] }
                                  .transform_values { |results| results.map { it.public_send(value_column) }.min }

        candidates.filter do |live_result|
          value = live_result.public_send(value_column)
          region = regions_by_result[live_result][region_column]
          standing_record = standing_records_by_type_and_scope.dig(record_type, scope, region)

          value == best_in_round[region] && (standing_record.nil? || value <= standing_record)
        end
      end

      # The record scopes go from narrowest to widest, and a record of a wider scope is always also a record
      # of every narrower one.
      candidates.flat_map do |live_result|
        qualifying_by_scope.keys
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

    # The best standing value of every region, as a nested hash.
    # Official and live records are both reduced to their best value per region with one grouped query each,
    # then merged, so a live record only counts where it beats the official one.
    # Live records of this round and of later rounds are left out: this round is the one being recomputed,
    # and later rounds happened after it, so their records cannot be the standard this round is measured against.
    def self.standing_records_by_type_and_scope(round)
      later_round_results = LiveResult.where(round: round.competition_event.rounds.where(number: round.number..))

      standing_records = [
        RegionalRecord.where(event_id: round.event_id),
        LiveRecord.where(event_id: round.event_id).where.not(live_result: later_round_results),
      ].flat_map do |records|
        records.group(:record_type, :record_scope, :country_id, :continent_id)
               .minimum(:value)
               .map do |(record_type, record_scope, country_id, continent_id), value|
                 { record_type: record_type.to_sym, record_scope: record_scope, country_id: country_id, continent_id: continent_id, value: value }
               end
      end

      standing_records.group_by { it[:record_type] }.transform_values do |records_of_type|
        records_of_type.group_by { it[:record_scope] }.to_h do |scope, records_of_scope|
          [scope, best_value_by_region(records_of_scope, REGION_COLUMN_BY_SCOPE[scope])]
        end
      end
    end

    def self.best_value_by_region(records, region_column)
      records.group_by { it[region_column] }
             .transform_values { |records_of_region| records_of_region.pluck(:value).min }
    end

    def self.update_record_tags(round, live_results, live_records)
      markers_by_result_and_type = live_records.group_by { it[:live_result_id] }.transform_values do |records_of_result|
        records_of_result.group_by { it[:record_type] }
                         .transform_values do |records|
                           widest_record = records.max_by { it[:record_scope] }
                           marker_for(LiveRecord.record_scopes.key(widest_record[:record_scope]), widest_record[:continent_id])
                         end
      end

      changed_tags = live_results.flat_map do |live_result|
        ResultUpdater::VALUE_COLUMN.keys.filter_map do |record_type|
          current_tag = live_result.public_send(:"#{record_type}_record_tag")
          record_marker = markers_by_result_and_type.dig(live_result.id, record_type.to_s)

          [live_result, record_type, record_marker] if record_marker != current_tag && (record_marker.present? || ResultUpdater.record_marker?(current_tag))
        end
      end

      lost_records, new_records = changed_tags.partition { |_, _, record_marker| record_marker.nil? }

      (new_records + pr_tags_for(round, lost_records))
        .group_by { |_, record_type, tag| [record_type, tag] }
        .each { |(record_type, tag), changes| LiveResult.where(id: changes.map { it.first.id }).update_all("#{record_type}_record_tag" => tag) }
    end

    # If a person lost a record, that will still be a PR
    def self.pr_tags_for(round, lost_records)
      return [] if lost_records.empty?

      previous_round_ids = round.competition_event.rounds.where(number: ...round.number).ids
      persons_by_wca_id = Person.current
                                .where(wca_id: lost_records.map { |live_result, _| live_result.registration.wca_id })
                                .includes(:ranks_single, :ranks_average)
                                .index_by(&:wca_id)

      lost_records.map do |live_result, record_type|
        value = live_result.public_send(ResultUpdater::VALUE_COLUMN[record_type])
        person = persons_by_wca_id[live_result.registration.wca_id]

        [live_result, record_type, ResultUpdater.compute_pr(live_result, value, person, record_type, previous_round_ids)]
      end
    end

    # Ported from WCA Live's Scoretaking.list_recent_records: when a record was broken several times only the best
    # value stays (ties stay together), and every result is listed once with its widest record that still stands.
    # A wider record also holds every narrower scope, so it takes those away from worse results of its region too.
    def self.recent(since)
      live_records = LiveRecord.joins(live_result: { round: :competition })
                               .where(competitions: { start_date: since.. })
                               .includes(live_result: [:user, { round: %i[competition_event competition] }])

      best_value_by_key = live_records.group_by { record_key(it) }
                                      .transform_values { |records_of_key| records_of_key.map(&:value).min }

      widest_records = live_records.filter { it.value == best_value_by_key[record_key(it)] }
                                   .group_by { [it.live_result_id, it.record_type] }
                                   .values
                                   .map { |records_of_result| records_of_result.max_by { LiveRecord.record_scopes[it.record_scope] } }

      widest_records.sort_by do |live_record|
        [
          -LiveRecord.record_scopes[live_record.record_scope],
          -live_record.live_result.last_attempt_entered_at.to_f,
          ResultUpdater::VALUE_COLUMN.keys.index(live_record.record_type.to_sym),
        ]
      end
    end

    def self.record_key(live_record)
      region_column = REGION_COLUMN_BY_SCOPE[live_record.record_scope]
      [live_record.event_id, live_record.record_type, live_record.record_scope, region_column && live_record[region_column]]
    end

    def self.marker_for(record_scope, continent_id)
      case record_scope.to_sym
      when :world then "WR"
      when :continental then Continent.c_find(continent_id).record_name
      when :national then "NR"
      end
    end
  end
end
