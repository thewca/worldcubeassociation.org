# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Admin Results" do
  let!(:wrt_member) { create(:user, :wrt_member) }
  let!(:other_wrt_member) { create(:user, :wrt_member) }

  describe "GET /admin/posting-index" do
    let!(:competition_with_ticket) { create(:competition, :with_valid_submitted_results) }
    let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition_with_ticket, status: :warnings_verified) }
    let!(:legacy_competition) { create(:competition, :with_valid_submitted_results, posting_user: wrt_member) }

    it "returns pending competitions with ticket status and posting user" do
      sign_in wrt_member

      get results_posting_dashboard_path(format: :json)

      expect(response).to be_successful
      body = response.parsed_body
      expect(body["current_user"]["id"]).to eq wrt_member.id

      competitions_by_id = body["competitions"].index_by { |c| c["id"] }
      expect(competitions_by_id.keys).to contain_exactly(competition_with_ticket.id, legacy_competition.id)

      with_ticket = competitions_by_id[competition_with_ticket.id]
      expect(with_ticket["posting_user"]).to be_nil
      expect(with_ticket.dig("result_ticket", "id")).to eq ticket_metadata.ticket.id
      expect(with_ticket.dig("result_ticket", "metadata")).to eq({ "status" => "warnings_verified" })

      legacy = competitions_by_id[legacy_competition.id]
      expect(legacy.dig("posting_user", "id")).to eq wrt_member.id
      expect(legacy["result_ticket"]).to be_nil
    end

    it "redirects non-WRT users" do
      sign_in create(:user)

      get results_posting_dashboard_path(format: :json)

      expect(response).to redirect_to(root_url)
    end
  end

  describe "POST /admin/posting/:competition_id/lock" do
    let!(:competition) { create(:competition, :with_valid_submitted_results) }

    context "with a submitted competition result ticket" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :submitted) }

      it "locks the competition, transitions ticket status to locked_for_posting, and returns the updated competition" do
        sign_in wrt_member

        post lock_posting_path(competition)

        expect(response).to be_successful
        body = response.parsed_body
        expect(body["id"]).to eq competition.id
        expect(body.dig("posting_user", "id")).to eq wrt_member.id
        expect(body.dig("posting_user", "name")).to eq wrt_member.name
        expect(body.dig("result_ticket", "id")).to eq ticket_metadata.ticket.id
        expect(body.dig("result_ticket", "metadata", "status")).to eq "locked_for_posting"

        expect(competition.reload.posting_user).to eq wrt_member
        expect(ticket_metadata.reload).to be_locked_for_posting
      end
    end

    context "without a competition result ticket" do
      it "locks the competition and returns the updated competition" do
        sign_in wrt_member

        post lock_posting_path(competition)

        expect(response).to be_successful
        body = response.parsed_body
        expect(body["id"]).to eq competition.id
        expect(body.dig("posting_user", "id")).to eq wrt_member.id
        expect(body["result_ticket"]).to be_nil
        expect(competition.reload.posting_user).to eq wrt_member
      end
    end

    context "when ticket status is already past submitted while unassigned" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :warnings_verified) }

      it "assigns the user without regressing ticket status" do
        sign_in wrt_member

        post lock_posting_path(competition)

        expect(response).to be_successful
        expect(response.parsed_body.dig("result_ticket", "metadata", "status")).to eq "warnings_verified"
        expect(competition.reload.posting_user).to eq wrt_member
        expect(ticket_metadata.reload).to be_warnings_verified
      end
    end

    context "when already locked by another WRT member" do
      let!(:competition) { create(:competition, :with_valid_submitted_results, posting_user: other_wrt_member) }

      it "returns conflict and preserves the existing assignee" do
        sign_in wrt_member

        post lock_posting_path(competition)

        expect(response).to have_http_status(:conflict)
        expect(response.parsed_body["error"]).to eq "This competition is already locked by #{other_wrt_member.name}."
        expect(competition.reload.posting_user).to eq other_wrt_member
      end
    end

    context "when already locked by the same WRT member" do
      let!(:competition) { create(:competition, :with_valid_submitted_results, posting_user: wrt_member) }

      it "returns conflict" do
        sign_in wrt_member

        post lock_posting_path(competition)

        expect(response).to have_http_status(:conflict)
        expect(response.parsed_body["error"]).to eq "This competition is already locked by #{wrt_member.name}."
      end
    end

    context "when the competition is not pending posting" do
      let!(:unsubmitted_competition) { create(:competition) }
      let!(:posted_competition) do
        create(:competition, :with_valid_submitted_results, results_posted_at: Time.current, results_posted_by: wrt_member.id)
      end

      it "returns unprocessable_content when results are not submitted" do
        sign_in wrt_member

        post lock_posting_path(unsubmitted_competition)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "This competition is not pending posting."
        expect(unsubmitted_competition.reload.posting_user).to be_nil
      end

      it "returns unprocessable_content when results are already posted" do
        sign_in wrt_member

        post lock_posting_path(posted_competition)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "This competition is not pending posting."
        expect(posted_competition.reload.posting_user).to be_nil
      end
    end

    it "redirects non-WRT users" do
      sign_in create(:user)

      post lock_posting_path(competition)

      expect(response).to redirect_to(root_url)
      expect(competition.reload.posting_user).to be_nil
    end
  end

  describe "DELETE /admin/posting/:competition_id/lock" do
    let!(:competition) { create(:competition, :with_valid_submitted_results, posting_user: wrt_member) }

    context "when assigned to current_user and ticket is locked_for_posting" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :locked_for_posting) }

      it "unlocks the competition, reverts ticket status to submitted, and returns the updated competition" do
        sign_in wrt_member

        delete unlock_posting_path(competition)

        expect(response).to be_successful
        body = response.parsed_body
        expect(body["id"]).to eq competition.id
        expect(body["posting_user"]).to be_nil
        expect(body.dig("result_ticket", "id")).to eq ticket_metadata.ticket.id
        expect(body.dig("result_ticket", "metadata", "status")).to eq "submitted"

        expect(competition.reload.posting_user).to be_nil
        expect(ticket_metadata.reload).to be_submitted
      end
    end

    context "when assigned to current_user without a ticket" do
      it "unlocks the competition" do
        sign_in wrt_member

        delete unlock_posting_path(competition)

        expect(response).to be_successful
        expect(response.parsed_body["posting_user"]).to be_nil
        expect(competition.reload.posting_user).to be_nil
      end
    end

    context "when assigned to current_user and ticket is already submitted" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :submitted) }

      it "unlocks the competition and keeps ticket status as submitted" do
        sign_in wrt_member

        delete unlock_posting_path(competition)

        expect(response).to be_successful
        expect(response.parsed_body["posting_user"]).to be_nil
        expect(response.parsed_body.dig("result_ticket", "metadata", "status")).to eq "submitted"
        expect(competition.reload.posting_user).to be_nil
        expect(ticket_metadata.reload).to be_submitted
      end
    end

    context "when ticket processing has already started" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :warnings_verified) }

      it "returns unprocessable_content and preserves the lock" do
        sign_in wrt_member

        delete unlock_posting_path(competition)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "Cannot unlock competition because processing has already started."
        expect(competition.reload.posting_user).to eq wrt_member
        expect(ticket_metadata.reload).to be_warnings_verified
      end
    end

    context "when assigned to another WRT member" do
      let!(:ticket_metadata) { create(:tickets_competition_result, competition: competition, status: :locked_for_posting) }

      it "returns forbidden and preserves the lock" do
        sign_in other_wrt_member

        delete unlock_posting_path(competition)

        expect(response).to have_http_status(:forbidden)
        expect(response.parsed_body["error"]).to eq "You can only unlock competitions assigned to you."
        expect(competition.reload.posting_user).to eq wrt_member
        expect(ticket_metadata.reload).to be_locked_for_posting
      end
    end

    context "when the competition is not locked" do
      let!(:competition) { create(:competition, :with_valid_submitted_results) }

      it "returns unprocessable_content" do
        sign_in wrt_member

        delete unlock_posting_path(competition)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "This competition is not locked."
      end
    end

    context "when the competition is not pending posting" do
      let!(:unsubmitted_competition) { create(:competition, posting_user: wrt_member) }

      it "returns unprocessable_content" do
        sign_in wrt_member

        delete unlock_posting_path(unsubmitted_competition)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "This competition is not pending posting."
        expect(unsubmitted_competition.reload.posting_user).to eq wrt_member
      end
    end

    it "redirects non-WRT users" do
      sign_in create(:user)

      delete unlock_posting_path(competition)

      expect(response).to redirect_to(root_url)
      expect(competition.reload.posting_user).to eq wrt_member
    end
  end
end
