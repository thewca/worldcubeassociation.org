# frozen_string_literal: true

class CreateLeadOrganizerRegions < ActiveRecord::Migration[8.1]
  def change
    create_table :lead_organizer_regions do |t|
      t.string :region_id, null: false, index: { unique: true }
      t.timestamps
    end
  end
end
