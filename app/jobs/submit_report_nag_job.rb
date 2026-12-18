# frozen_string_literal: true

class SubmitReportNagJob < WcaCronjob
  before_enqueue do
    # We only need to do this in prod
    throw :abort unless Rails.env.production?
  end

  def nag_needed?(competition)
    (competition.delegate_report.nag_sent_at || competition.end_date) <= 8.days.ago
  end

  def reminder_needed?(competition)
    competition.delegate_report.reminder_sent_at.blank? && 6.days.since(competition.end_date).today?
  end

  def perform
    competitions =
      Competition
      .visible
      .not_cancelled
      .includes(:delegate_report)
      .where(start_date: DelegateReport::REPORTS_ENABLED_DATE..) # Don't send nag emails for very old competitions without reports.
      .where(delegate_reports: { posted_at: nil })

    competitions.each do |competition|
      if reminder_needed?(competition)
        send_reminder(competition)
      elsif nag_needed?(competition)
        send_nag(competition)
      end
    end
  end

  private

    def send_nag(competition)
      mark_sent!(competition.delegate_report, :nag_sent_at)
      CompetitionsMailer.submit_report_nag(competition).deliver_now
    end

    def send_reminder(competition)
      mark_sent!(competition.delegate_report, :reminder_sent_at)
      CompetitionsMailer.submit_report_reminder(competition).deliver_now
    end

    # Skip validations: an invalid report (e.g. an oversized setup image uploaded before the size limit existed)
    #   must still record the timestamp, or the email is resent on every run. Raise if the write fails anyway.
    def mark_sent!(delegate_report, attribute)
      delegate_report[attribute] = Time.now
      delegate_report.save!(validate: false)
    end
end
