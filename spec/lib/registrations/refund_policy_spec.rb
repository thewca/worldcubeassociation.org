# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Registrations::RefundPolicy do
  def refund_policy_for(competition)
    registration = create(:registration, :paid, competition: competition)
    described_class.new(registration)
  end

  it 'uses Money arithmetic for currencies with non-standard subunits' do
    competition = create(
      :competition,
      :registration_open,
      currency_code: 'MGA',
      base_entry_fee_lowest_denomination: 1000,
      refund_policy_percent: 29,
      refund_policy_limit_date: 1.week.from_now,
    )

    policy = refund_policy_for(competition)
    expect(policy.calculated_refund_amount.cents).to eq(290)
  end

  [
    [75, 750, Money.new(750, 'USD')],
    [95, 950, Money.new(950, 'USD')],
  ].each do |refund_policy_percent, expected_cents, expected_amount|
    it "calculates a #{refund_policy_percent}% refund" do
      competition = create(
        :competition,
        :registration_open,
        base_entry_fee_lowest_denomination: 1000,
        refund_policy_percent: refund_policy_percent,
        refund_policy_limit_date: 1.week.from_now,
      )

      policy = refund_policy_for(competition)
      expect(policy.calculated_refund_amount).to eq(expected_amount)
      expect(policy.calculated_refund_amount.cents).to eq(expected_cents)
    end
  end

  it 'rounds fractional cents half up for percentages such as 75% and 95%' do
    {
      75 => 751,
      95 => 951,
    }.each do |refund_policy_percent, expected_cents|
      competition = create(
        :competition,
        :registration_open,
        base_entry_fee_lowest_denomination: 1001,
        refund_policy_percent: refund_policy_percent,
        refund_policy_limit_date: 1.week.from_now,
      )

      policy = refund_policy_for(competition)
      expect(policy.calculated_refund_amount.cents).to eq(expected_cents)
    end
  end
end
