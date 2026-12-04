# frozen_string_literal: true

class AddIs4PadToInboxResults < ActiveRecord::Migration[8.1]
  def change
    add_column :inbox_results, :is_4_pad, :boolean, default: false, null: false
  end
end
