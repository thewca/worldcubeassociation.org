# frozen_string_literal: true

class Api::V1::RegistrationPaymentsController < Api::V1::ApiController
  def show
    registration_id = params.require(:registration_id)
    registration = Registration.includes(
      :competition,
      { registration_history_entries: :registration_history_changes },
      registration_payments: [:refunding_registration_payments],
    ).find(registration_id)

    return head :unauthorized unless authenticated_user.id == registration.user_id || authenticated_user.can_manage_competition?(registration.competition)

    refund_policy = Registrations::RefundPolicy.new(registration)

    # Use `filter` here on purpose because the whole `registration_payments` list has been included above.
    #   Using `where` would create an SQL query, but it would also break (i.e. make redundant) the `includes` call above.
    root_payments = registration.registration_payments.filter { it.refunded_registration_payment_id.nil? }
    serialized_payments = root_payments.map do |payment|
      payment.to_v2_json(
        refunds: true,
        suggested_refund_amount: refund_policy.suggested_refund_amount(payment),
      )
    end

    render json: {
      charges: serialized_payments,
      refund_policy: serialize_refund_policy(refund_policy),
    }
  end

  private

    def serialize_refund_policy(refund_policy)
      calculated_refund_amount = refund_policy.calculated_refund_amount
      money_formatting_options = { no_cents_if_whole: false }

      {
        base_entry_fee_human: refund_policy.base_entry_fee && helpers.format_money(refund_policy.base_entry_fee, money_formatting_options),
        refund_policy_percent: refund_policy.refund_policy_percent,
        refund_policy_limit_date: refund_policy.refund_policy_limit_date,
        calculated_refund_amount_human: calculated_refund_amount && helpers.format_money(calculated_refund_amount, money_formatting_options),
        full_refund_reason: refund_policy.full_refund_reason,
      }
    end
end
