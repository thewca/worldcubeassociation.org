# frozen_string_literal: true

module ResultsValidators
  class ScheduleActivitiesValidator < GenericValidator
    ACTIVITY_OUTSIDE_COMPETITION_DATES_WARNING = :activity_outside_competition_dates_warning
    REGULATION_9L_ROUND_OVERLAP_WARNING = :regulation_9l_round_overlap_warning
    ACTIVITY_MISSING_FROM_SCHEDULE_WARNING = :activity_missing_from_schedule_warning

    def self.description
      "This validator checks that the competition's schedule is consistent with the competition's remaining data."
    end

    def self.automatically_fixable?
      false
    end

    def competition_associations(check_real_results: false)
      {
        rounds: [:competition_event],
        competition_venues: {
          venue_rooms: {
            schedule_activities: { child_activities: [:child_activities] },
          },
        },
        competition_events: {
          rounds: [:schedule_activities],
        },
      }
    end

    def run_validation(validator_data)
      validator_data.each do |competition_data|
        competition = competition_data.competition

        @warnings.concat(activities_outside_competition_dates_warnings(competition))
        @warnings.concat(round_order_warnings(competition))
        @warnings.concat(activities_missing_from_schedule_warnings(competition))
      end
    end

    private def activities_outside_competition_dates_warnings(competition)
      competition.competition_venues.flat_map do |venue|
        timezone = venue.timezone_id

        venue.venue_rooms.flat_map do |room|
          room.schedule_activities.filter_map do |activity|
            local_start = activity.start_time.in_time_zone(timezone)
            local_end   = activity.end_time.in_time_zone(timezone)

            next unless local_start.to_date < competition.start_date ||
                        local_start.to_date > competition.end_date ||
                        local_end > (competition.end_date + 1).in_time_zone(timezone)

            ValidationWarning.new(
              ACTIVITY_OUTSIDE_COMPETITION_DATES_WARNING,
              :schedule,
              competition.id,
              activity_name: activity.name,
              activity_code: activity.activity_code,
            )
          end
        end
      end
    end

    # Regulation 9l: a round must be completed before the next round of the same event starts.
    # Times are stored in UTC, so they compare correctly across venues in different timezones.
    private def round_order_warnings(competition)
      competition.competition_events.flat_map do |competition_event|
        # Regulation 9l2: the rounds of a Dual Round may overlap each other, so they are grouped together.
        #   Every one of them must still be completed before the round after the Dual Round starts.
        round_groups = competition_event.rounds.chunk_while do |round, next_round|
          round.linked_round_id? && round.linked_round_id == next_round.linked_round_id
        end

        round_groups.each_cons(2).flat_map do |previous_rounds, rounds|
          previous_rounds.product(rounds).filter_map do |previous_round, round|
            rounds_overlap_warning(competition, previous_round, round)
          end
        end
      end
    end

    private def rounds_overlap_warning(competition, previous_round, round)
      return if previous_round.schedule_activities.empty? || round.schedule_activities.empty?

      previous_round_end = previous_round.schedule_activities.map(&:end_time).max
      round_start = round.schedule_activities.map(&:start_time).min
      return unless round_start < previous_round_end

      ValidationWarning.new(
        REGULATION_9L_ROUND_OVERLAP_WARNING,
        :schedule,
        competition.id,
        round_id: round.human_id,
        previous_round_id: previous_round.human_id,
      )
    end

    private def activities_missing_from_schedule_warnings(competition)
      return [] unless competition.schedule_required?

      competition.activity_codes_missing_from_schedule.map do |activity_code|
        ValidationWarning.new(
          ACTIVITY_MISSING_FROM_SCHEDULE_WARNING,
          :schedule,
          competition.id,
          activity_code: activity_code,
        )
      end
    end
  end
end
