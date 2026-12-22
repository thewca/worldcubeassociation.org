# frozen_string_literal: true

class Api::V1::Live::LiveController < Api::V1::ApiController
  protect_from_forgery with: :null_session
  skip_before_action :require_user!, only: %i[round_results by_person podiums rounds]
  before_action :competition_from_params
  before_action :require_scoretaking_internal, except: :round_results

  def add_or_update_result
    results = params.expect(attempts: [%i[value attempt_number]])
    round_id = params.require(:round_id)
    registration_id = params.require(:registration_id)

    round = Round.find_by_wcif_id!(round_id, @competition.id, includes: [:live_results])

    require_scoretake!(@competition)

    # We create empty results when a round is open
    live_result = round.live_results.find_by(registration_id: registration_id)

    if live_result.blank?
      return render json: { error: Live::ErrorCodes::ROUND_NOT_OPEN }, status: :unprocessable_content unless round.live_results.any?

      return render json: { error: Live::ErrorCodes::COMPETITOR_NOT_IN_ROUND }, status: :unprocessable_content
    end

    return render json: { error: Live::ErrorCodes::ZERO_ATTEMPT_VALUE }, status: :unprocessable_content if results.any? { it[:value].to_i.zero? }

    UpdateLiveResultJob.perform_later(live_result, results, authenticated_user.id)

    render json: { status: "ok" }, status: :accepted
  end

  def batch_add_or_update_results
    entries = params.expect(results: [[:registration_id, { attempts: [%i[value attempt_number]] }]])
    round_id = params.require(:round_id)

    round = Round.find_by_wcif_id!(round_id, @competition.id, includes: [:live_results])

    require_scoretake!(@competition)

    return render json: { error: Live::ErrorCodes::ROUND_NOT_OPEN }, status: :unprocessable_content unless round.live_results.any?

    job_entries = entries.map do |entry|
      registration_id = entry[:registration_id]
      results = entry[:attempts]

      live_result = round.live_results.find_by(registration_id: registration_id)

      return render json: { error: Live::ErrorCodes::COMPETITOR_NOT_IN_ROUND, registration_id: registration_id }, status: :unprocessable_content if live_result.blank?

      return render json: { error: Live::ErrorCodes::ZERO_ATTEMPT_VALUE, registration_id: registration_id }, status: :unprocessable_content if results.any? { it[:value].to_i.zero? }
      return render json: { error: Live::ErrorCodes::NO_ATTEMPTS, registration_id: registration_id }, status: :unprocessable_content if results.empty?

      { live_result: live_result, results: results }
    end

    BatchUpdateLiveResultJob.perform_later(round, job_entries, authenticated_user.id)

    render json: { status: "ok" }, status: :accepted
  end

  def round_results
    wcif_id = params.require(:round_id)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id, includes: [:linked_round, { live_results: %i[live_attempts event] }])

    # The state hash covers every result value in the
    # payload and costs no more than loading the results we'd have to load anyway,
    # which lets us answer those polls with an empty 304.
    # Competitor names and the WCIF part of the payload are not covered by the hash and
    # would be served stale until the next result comes in, which we can live with.
    state_hash = round.current_state_hash(reload: false)

    return unless stale?(etag: state_hash, public: true)

    render json: round.to_live_results_json(state_hash: state_hash)
  end

  def rounds
    competition = Competition.includes(
      rounds: %i[live_results wcif_extensions],
    ).find(@competition.id)

    render json: { rounds: competition.rounds.map(&:to_live_info_json) }
  end

  def by_person
    registration_id = params.require(:registration_id)
    registration = @competition.registrations.find(registration_id)

    results = registration.live_results.includes(:live_attempts)

    user_wcif = registration.user.to_wcif(@competition, registration, version: Competition::WCIF_VERSION_CATALOGUE[:latest])
    user_wcif["results"] = results

    render json: user_wcif
  end

  def podiums
    final_rounds = @competition.rounds.includes(live_results: %i[live_attempts round event]).select(&:final_round?)

    render json: final_rounds.map { |r| r.to_live_results_json(only_podiums: true) }
  end

  def clear_round
    wcif_id = params.require(:round_id)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id)

    require_scoretake!(@competition)

    state = round.lifecycle_state

    return render json: { error: Live::ErrorCodes::ROUND_LOCKED }, status: :bad_request if state == Round::STATE_LOCKED

    return render json: { error: Live::ErrorCodes::ROUND_NOT_OPEN }, status: :bad_request if state != Round::STATE_OPEN

    recreated_rows = round.clear_round!(authenticated_user)

    render json: { status: "ok", recreated_rows: recreated_rows, state: round.lifecycle_state }
  end

  def close_round
    competition = Competition.find(params.require(:competition_id))
    wcif_id = params.require(:round_id)

    round = Round.find_by_wcif_id!(wcif_id, competition.id)

    require_scoretake!(competition)

    state = round.lifecycle_state

    return render json: { error: Live::ErrorCodes::ROUND_LOCKED }, status: :bad_request if state == Round::STATE_LOCKED

    return render json: { error: Live::ErrorCodes::ROUND_NOT_OPEN }, status: :bad_request if state != Round::STATE_OPEN

    return render json: { error: Live::ErrorCodes::ROUND_HAS_RESULTS }, status: :bad_request if round.completed_competitors.positive?

    round.close_round!(authenticated_user)

    render json: { status: "ok", rounds: rounds_with_participation_source(round).map(&:to_live_info_json) }
  end

  def clear_competitor
    wcif_id = params.require(:round_id)
    registration_id = params.require(:registration_id)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id)

    require_scoretake!(@competition)

    result = round.live_results.find_by!(registration_id: registration_id)

    delete_count = Live::DiffHelper.broadcast_changes(round) do
      deleted = result.live_attempts.delete_all
      LiveResult.reset_counters(result.id, :live_attempts)
      result.assign_attributes(average: 0, best: 0, single_record_tag: nil, average_record_tag: nil)
      result.assign_attributes(advancing: false, advancing_questionable: false) unless result.locked?
      result.save!
      deleted
    end

    result.live_result_history_entries.create(action_source: "live_results", action_type: "cleared", entered_by: authenticated_user)

    render json: { status: "ok", deleted_attempts: delete_count }
  end

  def open_round
    wcif_id = params.require(:round_id)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id, includes: [:live_results])

    require_scoretake!(@competition)

    state = round.lifecycle_state

    return render json: { error: Live::ErrorCodes::PREVIOUS_ROUND_NOT_FINISHED }, status: :bad_request if state == Round::STATE_PENDING

    return render json: { error: Live::ErrorCodes::ROUND_ALREADY_OPEN }, status: :bad_request if [Round::STATE_OPEN, Round::STATE_LOCKED].include?(state)

    if state == Round::STATE_BLOCKED
      violation = round.insufficient_competitors_violation
      return render json: { error: Live::ErrorCodes::REGULATION_9M_VIOLATIONS[violation] }, status: :bad_request
    end

    return render json: { error: Live::ErrorCodes::NO_COMPETITORS_ADVANCING }, status: :bad_request if round.participation_source.advancing_competitor_ids.empty?

    round.open_and_lock_previous(authenticated_user)

    render json: { status: "ok", rounds: rounds_with_participation_source(round).map(&:to_live_info_json) }
  end

  def quit_competitor
    wcif_id = params.require(:round_id)
    registration_id = params.require(:registration_id)
    advancing_ids = params[:advancing_ids]

    require_scoretake!(@competition)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id, includes: [:live_results])
    result = round.live_results.find_by!(registration_id: registration_id)

    return render json: { error: Live::ErrorCodes::CANNOT_ADVANCE_IN_FIRST_ROUND }, status: :bad_request if advancing_ids.present? && round.first_round?

    return render json: { error: Live::ErrorCodes::COMPETITOR_HAS_RESULTS }, status: :bad_request if result.live_attempts.any?

    return render json: { error: Live::ErrorCodes::QUITTING_EMPTIES_ROUND }, status: :bad_request if advancing_ids.blank? && round.quitting_empties_round?([registration_id.to_i])

    to_advance = round.next_participating_without(registration_id) if advancing_ids.present?

    return render json: { error: Live::ErrorCodes::ADVANCING_COMPETITORS_MISMATCH, should_advance: to_advance }, status: :bad_request if advancing_ids.present? && advancing_ids.map(&:to_i) != to_advance&.pluck(:registration_id)

    quit_count = round.quit_from_round!(registration_id, authenticated_user, to_advance: to_advance)

    render json: { status: "ok", quit: quit_count }
  end

  def bulk_quit_competitors
    wcif_id = params.require(:round_id)
    registration_ids = params.require(:registration_ids).map(&:to_i)
    advancing_ids = params[:advancing_ids]

    require_scoretake!(@competition)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id, includes: [:live_results])
    results = round.live_results.where(registration_id: registration_ids).includes(:live_attempts)

    return render json: { error: Live::ErrorCodes::COMPETITOR_HAS_RESULTS }, status: :bad_request if results.any? { |r| r.live_attempts.any? }
    return render json: { error: Live::ErrorCodes::CANNOT_ADVANCE_IN_FIRST_ROUND }, status: :bad_request if advancing_ids.present? && round.first_round?
    return render json: { error: Live::ErrorCodes::QUITTING_EMPTIES_ROUND }, status: :bad_request if advancing_ids.blank? && round.quitting_empties_round?(registration_ids)

    to_advance = round.next_participating_without(registration_ids) if advancing_ids.present?

    return render json: { error: Live::ErrorCodes::ADVANCING_COMPETITORS_MISMATCH, should_advance: to_advance }, status: :bad_request if advancing_ids.present? && advancing_ids.map(&:to_i) != to_advance&.pluck(:registration_id)

    quit_count = round.bulk_quit_from_round!(registration_ids, authenticated_user, to_advance: to_advance)

    render json: { status: "ok", quit: quit_count }
  end

  def next_if_quit
    wcif_id = params.require(:round_id)
    registration_id = params.require(:registration_id)

    require_scoretake!(@competition)

    round = Round.find_by_wcif_id!(wcif_id, @competition.id, includes: [:live_results])

    to_advance = round.next_participating_without(registration_id)

    to_advance_competitor = @competition.registrations.find(to_advance.pluck(:registration_id))

    render json: { status: "ok", next_advancing: to_advance_competitor.map(&:to_live_json) }
  end

  def double_check
    round = Round.find_by_wcif_id!(params.require(:round_id), @competition.id)

    require_scoretake!(@competition)

    results = round.live_results.includes(:live_attempts, :event, :last_scoretaker).reorder(last_attempt_entered_at: :desc)
    scoretaker_id = params[:user_id].presence&.to_i
    results_to_check = scoretaker_id.present? ? results.filter { it.last_scoretaker&.id == scoretaker_id } : results

    # Built by hand because User#serializable_hash runs extra queries per user
    scoretakers = results.filter_map(&:last_scoretaker).uniq.map { { user_id: it.id, name: it.name } }

    render json: { results: results_to_check, scoretakers: scoretakers }
  end

  def can_be_added_to_round
    round = Round.find_by_wcif_id!(params.require(:round_id), @competition.id)
    colinked_rounds = round.colinked_rounds

    require_scoretake!(@competition)

    # For a first round (incl. linked first rounds), anyone registered for the
    #   competition can be added on-site, even if they didn't register for the event
    registrations = round.first_round? ? @competition.registrations.accepted.competing : round.participation_source.live_competitors
    registrations = registrations.includes(:events, user: :delegate_role_metadata)

    render json: {
      registrations: registrations.map(&:to_v2_json),
      colinked_status: colinked_rounds.map(&:lifecycle_state),
    }
  end

  def add_competitor_to_round
    registration = @competition.registrations.find(params.require(:registration_id))
    round = Round.find_by_wcif_id!(params.require(:round_id), @competition.id)

    require_scoretake!(@competition)

    # Competitors take part in every round of a linked round, so we add them to all of those that have already been opened
    rounds = round.linked_round.present? ? round.linked_round.rounds : round.rounds

    rounds_with_states = rounds.index_with(&:lifecycle_state).filter { |_, state| Round::ADDABLE_STATES.include?(state) }

    return render json: { error: Live::ErrorCodes::ROUND_NOT_OPEN }, status: :bad_request if rounds_with_states.empty?

    ActiveRecord::Base.transaction do
      rounds_with_states.each do |r, state|
        locked = state == Round::STATE_LOCKED

        Live::DiffHelper.broadcast_changes(r) do
          r.create_empty_live_result(registration.id, locked_by: (authenticated_user if locked))
          r.recompute_live_columns(skip_advancing: locked)
        end
      end
    end

    render json: { status: "ok", competitor: registration.to_live_json }
  end

  private

    # Opening and closing a round also locks or unlocks the round(s) it draws its competitors from
    def rounds_with_participation_source(round)
      previous_rounds = round.first_round? ? [] : round.participation_source.rounds

      # The lifecycle changes were written with `update_all`/`insert_all`, so loaded associations are stale
      [round, *previous_rounds].map(&:reload)
    end

    def competition_from_params
      @competition = Competition.find(params.require(:competition_id))
    end

    def require_scoretaking_internal
      @competition ||= competition_from_params
      raise WcaExceptions::NotPermitted.new("Scoretaking software needs to be set to Internal") unless @competition.scoretaking_software_internal?
    end
end
