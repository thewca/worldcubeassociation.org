# frozen_string_literal: true

require "rails_helper"

RSpec.describe "WCA Live API" do
  describe "PUT #add_competitor_to_round" do
    let!(:delegate) { create(:delegate) }
    let(:competition) { create(:competition, scoretaking_software: :internal, event_ids: %w[333], delegates: [delegate]) }

    before { sign_in delegate }

    it "can't add a registration from another competition" do
      round = create(:round, competition: competition, event_id: "333")
      round.open_round!(delegate)
      other_registration = create(:registration, :pending)

      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round.wcif_id, other_registration.id)

      expect(response).to have_http_status(:not_found)
      expect(LiveResult.where(registration_id: other_registration.id)).to be_empty
    end

    it "refuses to add a competitor to a round that is not open yet" do
      round = create(:round, competition: competition, event_id: "333")
      registration = create(:registration, :accepted, competition: competition)

      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round.wcif_id, registration.id)

      expect(response).to have_http_status(:bad_request)
      expect(response.parsed_body["error"]).to eq Live::ErrorCodes::ROUND_NOT_OPEN
      expect(round.live_results).to be_empty
    end

    it "adds a competitor to a locked round without touching advancement" do
      registration = create(:registration, :accepted, competition: competition)
      round1 = create(:round, competition: competition, event_id: "333", number: 1, total_number_of_rounds: 2)
      round2 = create(:round, competition: competition, event_id: "333", number: 2, total_number_of_rounds: 2, participation_source: round1)
      round1.open_round!(delegate)
      round1.live_results.update_all(live_attempts_count: round1.format.expected_solve_count, advancing: true)
      round2.open_and_lock_previous(delegate)
      late_registration = create(:registration, :accepted, competition: competition)

      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round1.wcif_id, late_registration.id)

      expect(response).to be_successful
      late_result = round1.live_results.find_by!(registration_id: late_registration.id)
      expect(late_result).to be_locked
      expect(late_result.advancing).to be false
      expect(round1.live_results.find_by!(registration_id: registration.id).advancing).to be true
      expect(round1.reload.lifecycle_state).to eq Round::STATE_LOCKED

      UpdateLiveResultJob.perform_now(late_result, Array.new(5) { |j| { value: 500, attempt_number: j + 1 } }, delegate.id)

      expect(late_result.reload.advancing).to be false
      expect(round1.live_results.find_by!(registration_id: registration.id).advancing).to be true
    end

    it "leaves the next round's results unchanged when adding a competitor's results to a locked round" do
      registration = create(:registration, :accepted, competition: competition)
      round1 = create(:round, competition: competition, event_id: "333", number: 1, total_number_of_rounds: 2)
      round2 = create(:round, competition: competition, event_id: "333", number: 2, total_number_of_rounds: 2, participation_source: round1)
      round1.open_round!(delegate)
      round1.live_results.update_all(live_attempts_count: round1.format.expected_solve_count, advancing: true)
      round2.open_and_lock_previous(delegate)
      late_registration = create(:registration, :accepted, competition: competition)

      round2_results = round2.live_results.reload.map(&:attributes)
      expect(round2_results.pluck("registration_id")).to eq [registration.id]

      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round1.wcif_id, late_registration.id)
      expect(response).to be_successful

      late_result = round1.live_results.find_by!(registration_id: late_registration.id)
      UpdateLiveResultJob.perform_now(late_result, Array.new(5) { |j| { value: 500, attempt_number: j + 1 } }, delegate.id)

      expect(round2.live_results.reload.map(&:attributes)).to eq round2_results
    end

    it "keeps the original locking user when re-adding a competitor to a locked round" do
      locking_user = create(:user)
      registration = create(:registration, :accepted, competition: competition)
      round = create(:round, competition: competition, event_id: "333")
      round.open_round!(delegate)
      round.lock_results(locking_user)

      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round.wcif_id, registration.id)

      expect(response).to be_successful
      expect(round.live_results.find_by!(registration_id: registration.id).locked_by).to eq locking_user
    end

    it "recalculates advancing when a competitor is added to a round with complete results" do
      registrations = create_list(:registration, 8, :accepted, competition: competition, event_ids: ["333"])
      round = create(:round, number: 1, total_number_of_rounds: 2, competition: competition, event_id: "333")
      create(:round, number: 2, total_number_of_rounds: 2, competition: competition, event_id: "333",
                     participation_source: round, participation_condition: ResultConditions::Ranking.new(scope: "average", value: 6))
      round.open_round!(delegate)

      registrations.each_with_index do |registration, i|
        result = round.live_results.find_by!(registration_id: registration.id)
        UpdateLiveResultJob.perform_now(result, Array.new(5) { |j| { value: (i + 1) * 1000, attempt_number: j + 1 } }, delegate.id)
      end

      expect(round.live_results.reload.where(advancing: true).count).to eq 6

      new_registration = create(:registration, :accepted, competition: competition, event_ids: ["333"])
      put api_v1_competition_live_add_competitor_to_round_path(competition.id, round.wcif_id, new_registration.id)

      expect(response).to be_successful
      # The new competitor could still beat 6th place, so only the top 5 are certain to advance
      expect(round.live_results.reload.where(advancing: true).count).to eq 5
      expect(round.live_results.find_by!(registration_id: registrations[5].id).advancing).to be false
    end
  end
end
