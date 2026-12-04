# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Admin Results" do
  describe "Posting Check In" do
    let!(:competition) { create(:competition, :with_valid_submitted_results) }
    let!(:wrt_member) { create(:user, :wrt_member) }

    it "locks a competition and returns the correct attributes" do
      sign_in wrt_member
      post start_posting_path, params: {
        'competition_ids' => [competition.id],
      }
      expect(response).to be_successful
      response_json = response.parsed_body
      expect(response_json["message"]).to eq "Competitions successfully locked, go on posting!"
      get results_posting_dashboard_path(format: :json)
      expect(response).to be_successful
      competitions = response.parsed_body["competitions"]
      expect(competitions.size).to eq 1
      expect(competitions[0]["id"]).to eq competition.id
      expect(competitions[0]["posting_user"]["id"]).to eq wrt_member.id
    end

    it "does not overwrite ticket status if it is not submitted" do
      ticket = create(:tickets_competition_result, competition: competition, status: :created_wca_ids)
      sign_in wrt_member

      post start_posting_path, params: {
        'competition_ids' => [competition.id],
      }

      expect(response).to be_successful
      expect(ticket.reload.status).to eq "created_wca_ids"
      expect(competition.reload.posting_by).to eq wrt_member.id
    end
  end
end
