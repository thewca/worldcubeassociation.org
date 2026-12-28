# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'API Registration Payments' do
  describe 'GET #show' do
    let!(:competition) { create(:competition, :stripe_connected) }
    let(:reg) { create(:registration, :paid, competition: competition) }

    def request_payments
      api_sign_in_as(reg.user)
      get api_v1_registration_payments_path(reg), as: :json
    end

    it 'returns an unrefunded registration payment' do
      request_payments
      expect(response).to have_http_status(:ok)
    end

    it 'charge has 1000 amount refundable' do
      request_payments

      charge = response.parsed_body['charges'].first
      expect(charge['iso_amount_refundable']).to eq(1000)
    end

    it 'suggests the full refundable amount when there is no refund policy' do
      request_payments

      charge = response.parsed_body['charges'].first
      expect(charge['iso_amount_suggested_refund']).to eq(1000)
      expect(response.parsed_body.dig('refund_policy', 'calculated_refund_amount_human')).to be_nil
      expect(response.parsed_body.dig('refund_policy', 'full_refund_reason')).to be_nil
    end

    it 'returns 500 amount refundable with partial refund' do
      create(:registration_payment, :refund, registration: reg, amount_lowest_denomination: -500)
      request_payments

      charge = response.parsed_body['charges'].first
      expect(charge['iso_amount_refundable']).to eq(500)
      expect(charge['iso_amount_suggested_refund']).to eq(500)
    end

    it 'returns 0 amount refundable with full refund' do
      create(:registration_payment, :refund, registration: reg)
      request_payments

      charge = response.parsed_body['charges'].first
      expect(charge['iso_amount_refundable']).to eq(0)
      expect(charge['iso_amount_suggested_refund']).to eq(0)
    end

    [
      [75, 750, '$7.50 (United States Dollar)'],
      [90, 900, '$9.00 (United States Dollar)'],
      [95, 950, '$9.50 (United States Dollar)'],
    ].each do |refund_policy_percent, expected_cents, expected_human|
      context "when the competition has a #{refund_policy_percent}% refund policy" do
        let!(:competition) do
          create(
            :competition,
            :stripe_connected,
            :registration_open,
            refund_policy_percent: refund_policy_percent,
            refund_policy_limit_date: 1.week.from_now,
          )
        end

        it 'calculates the suggested refund from the policy' do
          request_payments

          policy = response.parsed_body['refund_policy']
          expect(policy['base_entry_fee_human']).to eq('$10.00 (United States Dollar)')
          expect(policy['refund_policy_percent']).to eq(refund_policy_percent)
          expect(policy['calculated_refund_amount_human']).to eq(expected_human)
          expect(policy['full_refund_reason']).to be_nil
          expect(response.parsed_body.dig('charges', 0, 'iso_amount_suggested_refund')).to eq(expected_cents)
        end
      end
    end

    context 'when the registration has paid event fees' do
      let!(:competition) do
        create(
          :competition,
          :stripe_connected,
          :registration_open,
          base_entry_fee_lowest_denomination: 1000,
          refund_policy_percent: 50,
          refund_policy_limit_date: 1.week.from_now,
        )
      end

      it 'includes event fees in the registration fee calculation' do
        competition.competition_events.find_by(event_id: '333').update!(fee_lowest_denomination: 500)
        request_payments

        policy = response.parsed_body['refund_policy']
        expect(policy['calculated_refund_amount_human']).to eq('$7.50 (United States Dollar)')
        expect(response.parsed_body.dig('charges', 0, 'iso_amount_suggested_refund')).to eq(750)
      end
    end

    context 'when the registration is on the waiting list' do
      let!(:competition) do
        create(
          :competition,
          :stripe_connected,
          :registration_open,
          refund_policy_percent: 50,
          refund_policy_limit_date: 1.week.from_now,
          waiting_list_deadline_date: 3.weeks.from_now,
        )
      end
      let(:reg) { create(:registration, :paid, :waiting_list, competition: competition) }

      it 'calculates a full refund' do
        request_payments

        policy = response.parsed_body['refund_policy']
        expect(policy['calculated_refund_amount_human']).to eq('$10.00 (United States Dollar)')
        expect(policy['full_refund_reason']).to eq('waiting_list')
        expect(response.parsed_body.dig('charges', 0, 'iso_amount_suggested_refund')).to eq(1000)
      end
    end

    context 'when the registration is still on the waiting list after the waiting list deadline' do
      let!(:competition) do
        create(
          :competition,
          :stripe_connected,
          use_wca_registration: true,
          registration_open: 4.weeks.ago,
          registration_close: 3.weeks.ago,
          starts: 1.week.from_now,
          ends: 1.week.from_now,
          refund_policy_percent: 50,
          refund_policy_limit_date: 2.weeks.ago,
          waiting_list_deadline_date: 1.week.ago,
        )
      end
      let(:reg) { create(:registration, :paid, :waiting_list, competition: competition) }

      it 'calculates a full refund' do
        request_payments

        policy = response.parsed_body['refund_policy']
        expect(policy['calculated_refund_amount_human']).to eq('$10.00 (United States Dollar)')
        expect(policy['full_refund_reason']).to eq('waiting_list_deadline')
        expect(response.parsed_body.dig('charges', 0, 'iso_amount_suggested_refund')).to eq(1000)
      end
    end

    context 'when the registration was cancelled while on the waiting list' do
      let!(:competition) do
        create(
          :competition,
          :stripe_connected,
          :registration_open,
          refund_policy_percent: 50,
          refund_policy_limit_date: 1.week.from_now,
          waiting_list_deadline_date: 3.weeks.from_now,
        )
      end

      it 'calculates a full refund' do
        reg.update_lanes!({ user_id: reg.user_id, competing: { status: 'waiting_list' } }.with_indifferent_access, reg.user_id)
        reg.update_lanes!({ user_id: reg.user_id, competing: { status: 'cancelled' } }.with_indifferent_access, reg.user_id)
        request_payments

        policy = response.parsed_body['refund_policy']
        expect(policy['calculated_refund_amount_human']).to eq('$10.00 (United States Dollar)')
        expect(policy['full_refund_reason']).to eq('cancelled_from_waiting_list')
        expect(response.parsed_body.dig('charges', 0, 'iso_amount_suggested_refund')).to eq(1000)
      end
    end
  end
end
