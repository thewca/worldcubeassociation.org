# frozen_string_literal: true

class AddIs4PadToCompetitions < ActiveRecord::Migration[8.1]
  def up
    add_column :competitions, :is_4_pad, :boolean, default: false, null: false
    execute "UPDATE competitions SET is_4_pad = TRUE WHERE start_date >= '2027-01-01'"
  end

  def down
    remove_column :competitions, :is_4_pad
  end
end
