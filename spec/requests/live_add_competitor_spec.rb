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
