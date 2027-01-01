# frozen_string_literal: true

class AddLeadOrganizerIdToCompetitions < ActiveRecord::Migration[8.1]
  def change
    add_reference :competitions, :lead_organizer, after: :lead_delegate_id
  end
end
