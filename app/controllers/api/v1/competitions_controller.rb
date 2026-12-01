# frozen_string_literal: true

class Api::V1::CompetitionsController < Api::V1::ApiController
  # Posted results are public data — the competition results pages render them for signed-out visitors.
  skip_before_action :require_user!, except: %i[permissions]

  # Mirrors the WCA Live landing page, which lists everything from one month back.
  LIVE_COMPETITIONS_LOOKBACK = 1.month

  MANAGE_COMPETITIONS_SCOPE = 'manage_competitions'

  # Role changes reaching the frontend a few hours late is acceptable for navigation and page guards;
  # every mutating endpoint still checks the live permissions itself.
  PERMISSIONS_CACHE_DURATION = 3.hours

  def live
    competitions = Competition.visible
                              .not_cancelled
                              .scoretaking_software_internal
                              .where(end_date: LIVE_COMPETITIONS_LOOKBACK.ago.to_date..)
                              .includes(:events, :championships)
                              .order_by_date

    upcoming, started = competitions.partition(&:upcoming?)
    in_progress, past = started.partition(&:in_progress?)

    render json: {
      upcoming: upcoming.as_json(Competition::INDEX_SERIALIZE_OPTIONS),
      in_progress: in_progress.as_json(Competition::INDEX_SERIALIZE_OPTIONS),
      past: past.reverse.as_json(Competition::INDEX_SERIALIZE_OPTIONS),
    }
  end

  def show
    competition = competition_from_params(associations: Competition::V1_INFO_INCLUDES)

    render json: competition.to_v1_info_json
  end

  def permissions
    competition = competition_from_params

    permissions = Rails.cache.fetch(["competition-permissions", competition.id, authenticated_user.id], expires_in: PERMISSIONS_CACHE_DURATION) do
      authenticated_user.competition_permissions(competition)
    end

    render json: permissions
  end

  # Every round of the competition with its results nested, ordered by event and round number.
  # The frontend regroups these by event or by person; the round carries the context that would
  # otherwise be repeated on each of its results.
  def results
    competition = competition_from_params
    rounds = competition.rounds
                        .includes(:competition_event, :linked_round, results: :result_attempts)
                        .sort_by { [it.event.rank, it.number] }

    return unless stale?(competition.results, public: competition.show_at_all?)

    render json: rounds.map(&:to_v1_results_json)
  end

  def podiums
    competition = competition_from_params

    return unless stale?(competition.results, public: competition.show_at_all?)

    render json: competition.to_v1_podiums_json
  end

  def head_to_head
    competition = competition_from_params
    rounds = competition.rounds
                        .h2h
                        .includes(
                          :competition_event,
                          { results: { person: :user } },
                          { live_results: :registration },
                          h2h_matches: [
                            { h2h_match_competitors: :user },
                            { h2h_sets: { h2h_attempts: %i[h2h_match_competitor live_attempt result_attempt] } },
                          ],
                        )

    render json: rounds.as_json(Round::H2H_SERIALIZE_OPTIONS)
  end

  private def competition_from_params(associations: {})
    competition_id = params[:competition_id] || params[:id]
    competition = Competition.includes(associations).find_by(id: competition_id)

    managing_user = authenticated_user if token_has_scope?(MANAGE_COMPETITIONS_SCOPE)
    # Unannounced competitions answer exactly like missing ones, so their IDs can't be probed.
    raise ActiveRecord::RecordNotFound.new("Competition with id #{competition_id} not found", Competition.name, :id, competition_id) unless competition&.user_can_view?(managing_user)

    competition
  end
end
