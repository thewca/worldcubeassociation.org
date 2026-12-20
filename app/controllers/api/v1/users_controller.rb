# frozen_string_literal: true

class Api::V1::UsersController < Api::V1::ApiController
  def should_claim_wca_id
    render json: { should_claim_wca_id: authenticated_user.should_claim_wca_id? }
  end

  def reset_should_claim_wca_id
    authenticated_user.update!(should_claim_wca_id: false)
    render json: { should_claim_wca_id: false }
  end
end
