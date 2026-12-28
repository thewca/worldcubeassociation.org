# frozen_string_literal: true

module Registrations
  class RefundPolicy
    def initialize(registration)
      @registration = registration
      @competition = registration.competition
    end

    attr_reader :registration, :competition

    def base_entry_fee
      competition.base_entry_fee
    end

    def refund_policy_percent
      competition.refund_policy_percent
    end

    def refund_policy_limit_date
      competition.refund_policy_limit_date
    end

    def full_refund_reason
      if registration.waitlisted?
        waiting_list_deadline_passed? ? 'waiting_list_deadline' : 'waiting_list'
      elsif registration.cancelled? && cancelled_from_waiting_list?
        'cancelled_from_waiting_list'
      end
    end

    def calculated_refund_amount
      return registration_fee if full_refund_reason.present?
      return nil unless refund_policy_percent.to_i.positive?

      # Money rounds the result according to the currency's subunit.
      registration_fee * refund_policy_percent / 100
    end

    def suggested_refund_amount(payment)
      available_amount = Money.new(payment.amount_available_for_refund, payment.currency_code)
      return available_amount if calculated_refund_amount.nil?

      [available_amount, calculated_refund_amount].min
    end

    private

      def registration_fee
        Money.new(
          competition.base_entry_fee_lowest_denomination.to_i + registration.competition_events.sum(&:fee_lowest_denomination),
          competition.currency_code,
        )
      end

      def waiting_list_deadline_passed?
        competition.waiting_list_deadline_date.present? && Time.zone.now >= competition.waiting_list_deadline_date
      end

      # WCRP 6.6.4: Competitors who cancel while on the waiting list are entitled to a full refund.
      # WCRP 6.6.5: Competitors still on the waiting list at the waiting list deadline are also entitled to a full refund.
      def cancelled_from_waiting_list?
        entries = registration.registration_history_entries.sort_by { |entry| [entry.created_at, entry.id] }
        status_history = entries.filter_map do |entry|
          change = entry.registration_history_changes.find { |history_change| history_change.key == 'competing_status' }
          change&.value
        end
        status_history[-2] == Registrations::Helper::STATUS_WAITING_LIST
      end
  end
end
