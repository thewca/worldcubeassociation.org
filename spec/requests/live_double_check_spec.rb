# frozen_string_literal: true

require "rails_helper"

RSpec.describe "WCA Live API" do
  describe "GET #double_check" do
    let!(:delegate) { create(:delegate) }
    let(:competition) { create(:competition, scoretaking_software: :internal, event_ids: %w[333], delegates: [delegate]) }
    let!(:registration_one) { create(:registration, :accepted, competition: competition, event_ids: %w[333]) }
    let!(:registration_two) { create(:registration, :accepted, competition: competition, event_ids: %w[333]) }
    let!(:registration_three) { create(:registration, :accepted, competition: competition, event_ids: %w[333]) }
    let(:first_scoretaker) { create(:user) }
    let(:second_scoretaker) { create(:user) }
    let(:round) { create(:round, competition: competition, event_id: "333") }

    def enter_result!(registration, scoretaker, entered_at)
      live_result = round.live_results.find_by!(registration: registration)
      live_result.update!(last_attempt_entered_at: entered_at)
      live_result.live_result_history_entries.create!(entered_by: scoretaker, entered_at: entered_at, action_type: :scoretaking, attempt_details: [1000])
    end

    before do
      sign_in delegate
      round.open_round!(delegate)

      enter_result!(registration_one, first_scoretaker, 3.minutes.ago)
      enter_result!(registration_one, second_scoretaker, 1.minute.ago)
      enter_result!(registration_two, first_scoretaker, 2.minutes.ago)
    end

    # Opening the round stamps empty results with the opening time, so they come first
    it "returns every result, newest entry first, and everyone who last entered one" do
      get api_v1_competition_live_live_round_double_check_path(competition.id, round.wcif_id)

      expect(response).to be_successful
      expect(response.parsed_body["results"].pluck("registration_id")).to eq [registration_three.id, registration_one.id, registration_two.id]
      expect(response.parsed_body["scoretakers"].pluck("user_id")).to contain_exactly(first_scoretaker.id, second_scoretaker.id)
    end

    it "orders by entry time even when the ranking order is different" do
      round.live_results.find_by!(registration: registration_two).update!(global_pos: 1)
      round.live_results.find_by!(registration: registration_one).update!(global_pos: 2)
      round.live_results.find_by!(registration: registration_three).update!(global_pos: 3)

      get api_v1_competition_live_live_round_double_check_path(competition.id, round.wcif_id)

      expect(response.parsed_body["results"].pluck("registration_id")).to eq [registration_three.id, registration_one.id, registration_two.id]
    end

    it "only returns results last entered by the given user" do
      get api_v1_competition_live_live_round_double_check_path(competition.id, round.wcif_id, user_id: first_scoretaker.id)

      expect(response).to be_successful
      expect(response.parsed_body["results"].pluck("registration_id")).to eq [registration_two.id]
      expect(response.parsed_body["scoretakers"].pluck("user_id")).to contain_exactly(first_scoretaker.id, second_scoretaker.id)
    end

    it "rejects a user without scoretaking privileges" do
      sign_in create(:user)

      get api_v1_competition_live_live_round_double_check_path(competition.id, round.wcif_id)

      expect(response).to have_http_status(:forbidden)
    end
  end
end
