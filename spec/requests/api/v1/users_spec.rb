# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API v1 Users" do
  let(:user) { create(:user) }

  it "requires the user to be logged in to read should_claim_wca_id" do
    get api_v1_user_should_claim_wca_id_path

    expect(response).to have_http_status(:unauthorized)
  end

  it "requires the user to be logged in to reset should_claim_wca_id" do
    delete api_v1_reset_user_should_claim_wca_id_path, as: :json

    expect(response).to have_http_status(:unauthorized)
  end

  context "when logged in" do
    before { api_sign_in_as(user) }

    describe "GET #should_claim_wca_id" do
      it "returns false by default" do
        get api_v1_user_should_claim_wca_id_path

        expect(response).to be_successful
        expect(response.parsed_body).to eq({ "should_claim_wca_id" => false })
      end

      context "when should_claim_wca_id is true" do
        let(:user) { create(:user, should_claim_wca_id: true) }

        it "returns true" do
          get api_v1_user_should_claim_wca_id_path

          expect(response).to be_successful
          expect(response.parsed_body).to eq({ "should_claim_wca_id" => true })
        end
      end
    end

    describe "DELETE #reset_should_claim_wca_id" do
      context "when should_claim_wca_id is true" do
        let(:user) { create(:user, should_claim_wca_id: true) }

        it "resets should_claim_wca_id to false" do
          expect { delete api_v1_reset_user_should_claim_wca_id_path, as: :json }
            .to change { user.reload.should_claim_wca_id? }.from(true).to(false)
          expect(response).to be_successful
          expect(response.parsed_body).to eq({ "should_claim_wca_id" => false })
        end
      end

      it "succeeds when should_claim_wca_id is already false" do
        expect { delete api_v1_reset_user_should_claim_wca_id_path, as: :json }
          .not_to(change { user.reload.should_claim_wca_id? })
        expect(response).to be_successful
        expect(response.parsed_body).to eq({ "should_claim_wca_id" => false })
      end
    end
  end
end
