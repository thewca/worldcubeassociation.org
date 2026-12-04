# frozen_string_literal: true

require "rails_helper"

RSpec.describe "WCA Live API" do
  describe "PATCH #add_or_update_result" do
    let!(:delegate) { create(:delegate) }

    it "Updates a Live Result Correctly" do
      sign_in delegate

      competition = create(:competition, scoretaking_software: :internal, event_ids: ["333"], delegates: [delegate])
      round = create(:round, competition: competition, event_id: "333")
      registration = create(:registration, :accepted, competition: competition)
      create(:live_result, round: round, registration: registration)
      live_request = {
        attempts: [{ value: 111, attempt_number: 1 }, { value: 222, attempt_number: 2 }, { value: 333, attempt_number: 3 }, { value: 444, attempt_number: 4 }, { value: 555, attempt_number: 5 }],
        registration_id: registration.id,
      }

      patch api_v1_competition_live_update_results_path(competition.id, round.wcif_id), params: live_request, as: :json
      expect(response).to be_successful

      perform_enqueued_jobs

      result = LiveResult.find_by(round_id: round.id, registration_id: registration.id)
      expect(result).to be_present

      expect(result.live_attempts.map { |l| { attempt_number: l.attempt_number, value: l.value } }).to contain_exactly({ attempt_number: 1, value: 111 },
                                                                                                                       { attempt_number: 2, value: 222 },
                                                                                                                       { attempt_number: 3, value: 333 },
                                                                                                                       { attempt_number: 4, value: 444 },
                                                                                                                       { attempt_number: 5, value: 555 })
      expect(result.best).to eq 111
      expect(result.average).to eq 333
    end

    it "Clears a live result correctly" do
      sign_in delegate

      competition = create(:competition, scoretaking_software: :internal, event_ids: ["333"], delegates: [delegate])
      round = create(:round, competition: competition, event_id: "333")
      registration = create(:registration, :accepted, competition: competition)
      # Unbeatable standing NRs, so that clearing doesn't also broadcast a removed record tag
      standing_record_result = create(:result, event_id: "333")
      %w[single average].each do |record_type|
        create(:regional_record, result: standing_record_result, record_type: record_type, event_id: "333", country_id: registration.user.country.id)
      end
      create(:live_result, round: round, registration: registration)

      expect do
        put api_v1_competition_live_clear_competitor_in_round_path(competition.id, round.wcif_id, registration.id), as: :json
      end.to have_broadcasted_to(Live::Config.broadcast_key(competition.id, round.wcif_id))
        .from_channel(ApplicationCable::Channel)
        .with(hash_including("updated" => [Live::DiffHelper.compress_payload({ "registration_id" => registration.id, "average" => 0, "best" => 0, "live_attempts" => [], "bpa" => 1, "wpa" => -1, "pra" => 0 })]))

      result = LiveResult.find_by(round_id: round.id, registration_id: registration.id)
      expect(result).to be_present

      expect(result.live_attempts).to be_empty
      expect(result.best).to eq 0
      expect(result.average).to eq 0
    end

    it "Can't update result if it doesn't exist" do
      sign_in delegate

      competition = create(:competition, scoretaking_software: :internal, event_ids: ["333"], delegates: [delegate])
      round = create(:round, competition: competition, event_id: "333")
      registration = create(:registration, :accepted, competition: competition)

      live_request = {
        attempts: [{ value: 111, attempt_number: 1 }, { value: 222, attempt_number: 2 }, { value: 333, attempt_number: 3 }, { value: 444, attempt_number: 4 }, { value: 555, attempt_number: 5 }],
        registration_id: registration.id,
      }

      patch api_v1_competition_live_update_results_path(competition.id, round.wcif_id), params: live_request, as: :json
      expect(response).not_to be_successful
    end

    it "rejects a user without scoretaking privileges" do
      sign_in create(:user)

      competition = create(:competition, scoretaking_software: :internal, event_ids: ["333"], delegates: [delegate])
      round = create(:round, competition: competition, event_id: "333")
      registration = create(:registration, :accepted, competition: competition)
      create(:live_result, round: round, registration: registration)

      patch api_v1_competition_live_update_results_path(competition.id, round.wcif_id), params: {
        attempts: [{ value: 111, attempt_number: 1 }],
        registration_id: registration.id,
      }, as: :json

      expect(response).to have_http_status(:forbidden)
    end
  end
end
