# frozen_string_literal: true

module ResultsValidators
  class AdvancementConditionsValidator < GenericValidator
    # PV: There used to be an error for regulation 9M, but now all results
    # must belong to a round, and rails validations make sure the total
    # number of rounds is <= 4, and that each round number is unique.
    REGULATION_9M1_ERROR = :regulation_9m1_error
    REGULATION_9M2_ERROR = :regulation_9m2_error
    REGULATION_9M3_ERROR = :regulation_9m3_error
    REGULATION_9P1_ERROR = :regulation_9p1_error
    OLD_REGULATION_9P_ERROR = :no_competitor_eliminated_error
    ROUND_9P1_ERROR = :less_than_twenty_five_percent_eliminated_error
    TOO_MANY_QUALIFIED_WARNING = :too_many_qualified_warning
    NOT_ENOUGH_QUALIFIED_WARNING = :not_enough_qualified_warning
    COMPETED_NOT_QUALIFIED_ERROR = :competed_not_qualified_error
    ROUND_NOT_FOUND_ERROR = :round_not_found_error
    REGULATION_9V2_WARNING = :regulation_9v2_warning
    REGULATION_9V3_WARNING = :regulation_9v3_warning

    # These are the old "(combined) qualification" and "b-final" rounds.
    # They are not taken into account in advancement conditions.
    IGNORE_ROUND_TYPES = %w[0 h b].freeze

    def self.description
      "This validator checks that advancement between rounds is correct according to the regulations."
    end

    def self.automatically_fixable?
      false
    end

    def competition_associations(check_real_results: false)
      {
        rounds: [:competition_event, :participation_source, { linked_round: { rounds: [:competition_event] } }],
        championships: [],
      }
    end

    # Sort key matching Result.merged_dual_rounds: primary score (average or best per format,
    # with DNF/<=0 ranked worst), then best, then id. Lower sorts first (better).
    private def dual_round_sort_key(result)
      primary = result.format.sort_by == "average" ? result.average : result.best
      [primary <= 0 ? 1 : 0, primary, result.best <= 0 ? 1 : 0, result.best, result.id]
    end

    def run_validation(validator_data)
      validator_data.each do |competition_data|
        competition = competition_data.competition
        comp_start_date = competition.start_date
        # Uses the preloaded championships, because `any_championship?` (and with it
        #   `Round#final_round_of_championship?`) always fires a fresh query
        is_championship = competition.championships.any?

        results_by_event_id = competition_data.results.group_by(&:event_id)
        results_by_event_id.each do |event_id, results_for_event|
          results_by_round_id = results_for_event.group_by(&:round_id)

          # We are filtering out H2H finals as their results are loaded via a different process until we transition
          # all results to be loaded via the live_results/live_attempts pipeline. See #13200 for more information.
          rounds_without_deprecated_types = competition.rounds
                                                       .filter { it.event_id == event_id }
                                                       .reject { IGNORE_ROUND_TYPES.include?(it.round_type_id) }
                                                       .reject(&:is_h2h_mock?)

          rounds_without_deprecated_types.each do |round|
            results = results_by_round_id[round.id]
            number_of_people_in_round = results.size
            remaining_number_of_rounds = round.total_number_of_rounds - round.number

            if number_of_people_in_round <= 7 && remaining_number_of_rounds.positive?
              # https://www.worldcubeassociation.org/regulations/#9m3: Rounds with 7 or fewer competitors must not have subsequent rounds.
              @errors << ValidationError.new(REGULATION_9M3_ERROR,
                                             :rounds, competition.id,
                                             round_id: round.human_id)
            end

            if number_of_people_in_round <= 15 && remaining_number_of_rounds > 1
              # https://www.worldcubeassociation.org/regulations/#9m2: Rounds with 15 or fewer competitors must have at most one subsequent round.
              @errors << ValidationError.new(REGULATION_9M2_ERROR,
                                             :rounds, competition.id,
                                             round_id: round.human_id)
            end

            if number_of_people_in_round <= 99 && remaining_number_of_rounds > 2
              # https://www.worldcubeassociation.org/regulations/#9m1: Rounds with 99 or fewer competitors must have at most two subsequent rounds.
              @errors << ValidationError.new(REGULATION_9M1_ERROR,
                                             :rounds, competition.id,
                                             round_id: round.human_id)
            end

            # https://www.worldcubeassociation.org/regulations/#9v2: Dual Rounds must not include the final round of a championship.
            #   Reported once per Dual Round, on its final round.
            if is_championship && round.final_round? && round.linked_round?
              @warnings << ValidationWarning.new(REGULATION_9V2_WARNING,
                                                 :rounds, competition.id,
                                                 round_id: round.human_id)
            end

            # https://www.worldcubeassociation.org/regulations/#9v3 (reported once per Dual Round, on its last round)
            if round.linked_round? && round == round.linked_round.last_round_in_link && !round.linked_round.same_settings_in_all_rounds?
              @warnings << ValidationWarning.new(REGULATION_9V3_WARNING,
                                                 :rounds, competition.id,
                                                 round_ids: round.linked_round.rounds.map(&:human_id).to_sentence)
            end

            # Initial rounds do not have any notion of "advancing" into them
            #   (ie you don't need to check the very first round or rounds linked to the very first round)
            next if round.initial_round?

            # Linked (dual) rounds are run as a single combined round, so the previous results
            # are the union of the previous round and any of its colinked rounds, keeping only
            # each competitor's best result (mirrors Result.merged_dual_rounds).
            previous_round_ids = round.participation_source.rounds.pluck(:id)
            previous_results = previous_round_ids
                               .flat_map { |id| results_by_round_id[id] || [] }
                               .group_by(&:person_id)
                               .map { |_, person_results| person_results.min_by { |r| dual_round_sort_key(r) } }
            number_of_people_in_previous_round = previous_results.size

            condition = round.participation_condition

            # Check that no one proceeded if they shouldn't have
            if condition.instance_of? ResultConditions::ResultAchieved
              current_persons = results.map(&:person_id)
              people_over_condition = previous_results.filter do |r|
                sort_by_column = r.format.sort_by == "single" ? :best : :average
                current_persons.include?(r.person_id) && r.send(sort_by_column) > condition.value
              end.map do |competitor|
                "#{competitor.name}#{" (#{competitor.wca_id})" if competitor.wca_id.present?}"
              end
              if people_over_condition.any?
                @errors << ValidationError.new(COMPETED_NOT_QUALIFIED_ERROR,
                                               :rounds, competition.id,
                                               round_id: round.human_id,
                                               ids: people_over_condition.join(","),
                                               condition: round.participation_condition_to_desc)
              end
            end

            # Dual Rounds per https://www.worldcubeassociation.org/regulations/#9v5 do not need checks
            #   on their advancement criteria, because everyone will advance anyways (and that's fine)
            is_within_dual_round = round.linked_round.present? && round != round.linked_round.first_round_in_link

            # Article 9p, since July 20, 2006 until April 13, 2010
            if comp_start_date.between?(Date.new(2006, 7, 20), Date.new(2010, 4, 13))
              if number_of_people_in_round >= number_of_people_in_previous_round
                @errors << ValidationError.new(OLD_REGULATION_9P_ERROR,
                                               :rounds, competition.id,
                                               round_id: round.human_id)
              end
            elsif !is_within_dual_round
              max_advancing = 3 * number_of_people_in_previous_round / 4
              # Article 9p1, since April 14, 2010
              # https://www.worldcubeassociation.org/regulations/#9p1: At least 25% of competitors must be eliminated between consecutive rounds of the same event.
              if number_of_people_in_round > max_advancing
                @errors << ValidationError.new(REGULATION_9P1_ERROR,
                                               :rounds, competition.id,
                                               round_id: round.human_id)
              end
              if condition.present?
                theoretical_number_of_people = condition.max_advancing(previous_results)
                if number_of_people_in_round > theoretical_number_of_people
                  @warnings << ValidationWarning.new(TOO_MANY_QUALIFIED_WARNING,
                                                     :rounds, competition.id,
                                                     round_id: round.human_id,
                                                     actual: number_of_people_in_round,
                                                     expected: theoretical_number_of_people,
                                                     condition: round.participation_condition_to_desc)
                end
                if theoretical_number_of_people > max_advancing
                  @errors << ValidationError.new(ROUND_9P1_ERROR,
                                                 :rounds, competition.id,
                                                 round_id: round.human_id,
                                                 condition: round.participation_condition_to_desc)
                end
                # This comes from https://github.com/thewca/worldcubeassociation.org/issues/5587
                if theoretical_number_of_people - number_of_people_in_round >= 3 &&
                   (number_of_people_in_round / theoretical_number_of_people) <= 0.8
                  @warnings << ValidationWarning.new(NOT_ENOUGH_QUALIFIED_WARNING,
                                                     :rounds, competition.id,
                                                     round_id: round.human_id,
                                                     expected: theoretical_number_of_people,
                                                     actual: number_of_people_in_round)
                end
              end
            end
          end
        end
      end
    end
  end
end
