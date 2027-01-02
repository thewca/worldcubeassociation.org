# frozen_string_literal: true

module ResultsValidators
  class ScramblesValidator < GenericValidator
    MISSING_SCRAMBLES_FOR_ROUND_ERROR = :missing_scrambles_for_round_error
    MISSING_SCRAMBLES_FOR_COMPETITION_ERROR = :missing_scrambles_for_competition_error
    MISSING_SCRAMBLES_FOR_GROUP_ERROR = :missing_scrambles_for_group_error
    MISSING_SCRAMBLES_FOR_MULTI_ERROR = :missing_scrambles_for_multi_error
    MULTIPLE_FMC_GROUPS_WARNING = :multiple_fmc_groups_warning
    WRONG_NUMBER_OF_SCRAMBLE_SETS_ERROR = :wrong_number_of_scramble_sets_error
    MBLD_SCRAMBLES_WARNING = :mbld_scrambles_warning
    DUPLICATE_SCRAMBLE_WITHIN_COMPETITION_WARNING = :duplicate_scramble_within_competition_warning
    SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING = :scrambles_used_at_other_competition_warning

    # Same rule as sanity check 21: in these events single scrambles are shared across competitions by chance,
    # so they are only reported when the same two competitions share at least 3 of them. That limit was tested
    # against the live data, where a limit of 2 reported pairs of competitions sharing 2 scrambles by chance.
    SMALL_SCRAMBLE_SPACE_EVENT_IDS = %w[222 skewb].freeze
    MIN_SHARED_SMALL_SCRAMBLE_SPACE_SCRAMBLES = 3

    SCRAMBLE_LOOKUP_BATCH_SIZE = 1000

    def self.description
      "This validator checks that all results have matching scrambles, and if possible, checks that the scrambles have the correct number of attempts compared to the expected round format."
    end

    def self.automatically_fixable?
      false
    end

    def include_scrambles?
      true
    end

    def run_validation(validator_data)
      usages_by_scramble_key = self.scramble_usages_by_key(validator_data)

      validator_data.each do |competition_data|
        competition = competition_data.competition

        results_for_comp = competition_data.results
        scrambles_for_comp = competition_data.scrambles

        if results_for_comp.any? && scrambles_for_comp.none?
          @errors << ValidationError.new(MISSING_SCRAMBLES_FOR_COMPETITION_ERROR,
                                         :scrambles, competition.id,
                                         competition_id: competition.id)
          next
        end

        # Get actual round ids from results
        results_by_round = results_for_comp.group_by(&:round)

        # Group scramble by round_id
        scrambles_by_round = scrambles_for_comp.group_by(&:round)

        (results_by_round.keys - scrambles_by_round.keys).each do |round|
          @errors << ValidationError.new(MISSING_SCRAMBLES_FOR_ROUND_ERROR,
                                         :scrambles, competition.id,
                                         round_id: round.human_id)
        end

        # For existing rounds and scrambles matching expected rounds in the WCA website,
        # check that the number of scrambles match at least the number of expected scrambles.
        scrambles_by_round.each do |round, round_scrambles|
          format = round.format
          expected_number_of_scrambles = format.expected_solve_count

          scrambles_by_group_id = round_scrambles.group_by(&:group_id)
          errors_for_round = []
          scrambles_by_group_id.each do |group_id, scrambles_for_group|
            # filter out extra scrambles
            actual_number_of_scrambles = scrambles_for_group.count { |element| !element.is_extra? }
            next unless actual_number_of_scrambles < expected_number_of_scrambles

            errors_for_round << ValidationError.new(MISSING_SCRAMBLES_FOR_GROUP_ERROR,
                                                    :scrambles, competition.id,
                                                    round_id: round.human_id, group_id: group_id,
                                                    actual: actual_number_of_scrambles,
                                                    expected: expected_number_of_scrambles)
          end
          # Check if the number of groups match the number of scramble sets specified.
          if scrambles_by_group_id.size != round.scramble_set_count
            errors_for_round << ValidationError.new(WRONG_NUMBER_OF_SCRAMBLE_SETS_ERROR,
                                                    :scrambles, competition.id,
                                                    round_id: round.human_id,
                                                    actual: scrambles_by_group_id.size,
                                                    expected: round.scramble_set_count)
          end
          if round.event_id == "333fm" && scrambles_by_group_id.size > 1
            @warnings << ValidationWarning.new(MULTIPLE_FMC_GROUPS_WARNING,
                                               :scrambles, competition.id,
                                               round_id: round.human_id)
          end
          if round.event_id == "333mbf"
            unless errors_for_round.size < scrambles_by_group_id.keys.size
              @errors << ValidationError.new(MISSING_SCRAMBLES_FOR_MULTI_ERROR,
                                             :scrambles, competition.id,
                                             round_id: round.human_id)
            end
            @warnings << ValidationWarning.new(MBLD_SCRAMBLES_WARNING,
                                               :scrambles, competition.id,
                                               round_id: round.human_id)
          else
            @errors.concat(errors_for_round)
          end
        end

        self.check_duplicate_scrambles_within_competition(competition, scrambles_for_comp)
        self.check_scrambles_used_at_other_competitions(competition, scrambles_for_comp, usages_by_scramble_key)
      end
    end

    private

      def scramble_usages_by_key(validator_data)
        scramble_strings = validator_data.flat_map { it.scrambles.map(&:scramble) }.uniq

        # MySQL stops using the scramble index for a very large `IN` list and scans the whole table instead.
        scramble_usages = scramble_strings.each_slice(SCRAMBLE_LOOKUP_BATCH_SIZE).flat_map do |scramble_strings_batch|
          Scramble.where(scramble: scramble_strings_batch)
                  .distinct
                  .pluck(:scramble, :competition_id, :event_id)
        end

        # The collation matches case-insensitively, so differently cased copies of a scramble (also across batches)
        # land under the same key with the same competition and event.
        scramble_usages.group_by { |scramble_string, _, _| scramble_key(scramble_string) }
                       .transform_values { |usages| usages.map { |_, competition_id, event_id| [competition_id, event_id] }.uniq }
      end

      def check_duplicate_scrambles_within_competition(competition, scrambles_for_comp)
        usages_of_reused_scrambles = scrambles_for_comp.group_by { scramble_key(it.scramble) }
                                                       .values
                                                       .filter { it.size > 1 }

        reused_scrambles_by_scramble_set_codes = usages_of_reused_scrambles.group_by { |usages| usages.map { scramble_set_code(it) }.uniq.sort }

        reused_scrambles_by_scramble_set_codes.each do |scramble_set_codes, reused_scrambles|
          @warnings << ValidationWarning.new(DUPLICATE_SCRAMBLE_WITHIN_COMPETITION_WARNING,
                                             :scrambles, competition.id,
                                             scramble_sets: scramble_set_codes.join(", "),
                                             count: reused_scrambles.size)
        end
      end

      def check_scrambles_used_at_other_competitions(competition, scrambles_for_comp, usages_by_scramble_key)
        scramble_and_other_competition_id_pairs = scrambles_for_comp.flat_map do |scramble|
          usages_by_scramble_key.fetch(scramble_key(scramble.scramble), [])
                                .filter { |other_competition_id, other_event_id| other_competition_id != competition.id && comparable_events?(scramble.event_id, other_event_id) }
                                .map { |other_competition_id, _| [scramble, other_competition_id] }
        end

        pairs_by_event_id_and_other_competition_id = scramble_and_other_competition_id_pairs.group_by { |scramble, other_competition_id| [scramble.event_id, other_competition_id] }
        reported_pairs = pairs_by_event_id_and_other_competition_id.filter { |(event_id, _), pairs| beyond_chance?(event_id, pairs) }
                                                                   .values
                                                                   .flatten(1)

        reported_pairs_by_round_and_other_competition_id = reported_pairs.group_by { |scramble, other_competition_id| [scramble.round, other_competition_id] }

        reported_pairs_by_round_and_other_competition_id.each do |(round, other_competition_id), pairs_in_round|
          @warnings << ValidationWarning.new(SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                             :scrambles, competition.id,
                                             round_id: round.wcif_id,
                                             other_competition_id: other_competition_id,
                                             count: pairs_in_round.map(&:first).uniq.size)
        end
      end

      # Like sanity check 21, small-scramble-space events are only compared within the same event,
      # and all other events only against each other (e.g. 333 against 333oh, but not against 222).
      def comparable_events?(event_id, other_event_id)
        if SMALL_SCRAMBLE_SPACE_EVENT_IDS.include?(event_id)
          event_id == other_event_id
        else
          SMALL_SCRAMBLE_SPACE_EVENT_IDS.exclude?(other_event_id)
        end
      end

      def beyond_chance?(event_id, shared_pairs)
        return true if SMALL_SCRAMBLE_SPACE_EVENT_IDS.exclude?(event_id)

        shared_scramble_keys = shared_pairs.map { |scramble, _| scramble_key(scramble.scramble) }.uniq
        shared_scramble_keys.size >= MIN_SHARED_SMALL_SCRAMBLE_SPACE_SCRAMBLES
      end

      # The sanity checks compare scrambles in SQL, where the utf8mb4_unicode_ci collation
      # ignores trailing spaces and letter case. Normalize the same way in Ruby, so that
      # the scrambles matched by `scramble_usages_by_key` end up in the same group.
      def scramble_key(scramble_string)
        scramble_string.rstrip.downcase
      end

      # Language-neutral, so the warning stays translatable: "333oh-r1 A" for scramble set A of 333oh-r1.
      def scramble_set_code(scramble)
        "#{scramble.round.wcif_id} #{scramble.group_id}"
      end
  end
end
