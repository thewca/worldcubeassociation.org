# frozen_string_literal: true

class TicketsCompetitionResult < ApplicationRecord
  self.table_name = "tickets_competition_result"

  enum :status, {
    submitted: "submitted",
    aborted: "aborted",
    locked_for_posting: "locked_for_posting",
    warnings_verified: "warnings_verified",
    merged_inbox_results: "merged_inbox_results",
    merged_inbox_scrambles: "merged_inbox_scrambles",
    newcomers_verified: "newcomers_verified",
    created_wca_ids: "created_wca_ids",
    posted: "posted",
  }

  has_one :ticket, as: :metadata, dependent: :destroy
  belongs_to :competition

  ACTION_TYPE = {
    verify_warnings: "verify_warnings",
    merge_inbox_results: "merge_inbox_results",
    merge_inbox_scrambles: "merge_inbox_scrambles",
    verify_newcomers: "verify_newcomers",
    create_wca_ids: "create_wca_ids",
  }.freeze

  def metadata_actions_allowed_for(ticket_stakeholder)
    if ticket_stakeholder.stakeholder == UserGroup.teams_committees_group_wrt
      [
        ACTION_TYPE[:verify_warnings],
        ACTION_TYPE[:merge_inbox_results],
        ACTION_TYPE[:merge_inbox_scrambles],
        ACTION_TYPE[:verify_newcomers],
        ACTION_TYPE[:create_wca_ids],
      ]
    else
      []
    end
  end

  def eligible_roles_for_bcc(user)
    return [] unless user.admin?

    [
      TicketStakeholder.stakeholder_roles[:actioner],
      TicketStakeholder.stakeholder_roles[:requester],
    ]
  end

  def self.create_ticket!(competition, delegate_message, submitted_delegate)
    ticket_metadata = TicketsCompetitionResult.create!(
      status: TicketsCompetitionResult.statuses[:submitted],
      competition_id: competition.id,
      delegate_message: delegate_message,
    )

    ticket = Ticket.create!(metadata: ticket_metadata)

    TicketStakeholder.create!(
      ticket_id: ticket.id,
      stakeholder: UserGroup.teams_committees_group_wrt,
      connection: TicketStakeholder.connections[:assigned],
      stakeholder_role: TicketStakeholder.stakeholder_roles[:actioner],
      is_active: true,
    )

    competition_stakeholder = TicketStakeholder.create!(
      ticket_id: ticket.id,
      stakeholder: competition,
      connection: TicketStakeholder.connections[:cc],
      stakeholder_role: TicketStakeholder.stakeholder_roles[:requester],
      is_active: true,
    )

    ticket_log = ticket.ticket_logs.create!(
      action_type: TicketLog.action_types[:create_ticket],
      acting_user_id: submitted_delegate.id,
      acting_stakeholder_id: competition_stakeholder.id,
    )
    ticket_log.ticket_log_changes.create!(
      field_name: TicketLogChange.field_names[:status],
      field_value: ticket_metadata.status,
    )
  end

  def merge_inbox_results
    ActiveRecord::Base.transaction do
      CompetitionResultsImport.merge_inbox_results(competition)

      self.update!(status: TicketsCompetitionResult.statuses[:merged_inbox_results])
    end
  end

  def merge_inbox_scrambles
    ActiveRecord::Base.transaction do
      CompetitionResultsImport.merge_inbox_scrambles(competition)

      self.update!(status: TicketsCompetitionResult.statuses[:merged_inbox_scrambles])
    end
  end

  def page_title
    competition.name
  end

  def unlockable?
    submitted? || locked_for_posting?
  end

  DEFAULT_SERIALIZE_OPTIONS = {
    include: {
      competition: { only: %i[id name use_wca_registration results_posted_at], methods: [], include: %i[posted_user] },
    },
  }.freeze

  def serializable_hash(options = nil)
    super(DEFAULT_SERIALIZE_OPTIONS.merge(options || {}))
  end
end
