# frozen_string_literal: true

class AddIs4PadToResultsAndLiveResults < ActiveRecord::Migration[8.1]
  def change
    add_column :results, :is_4_pad, :boolean, default: false, null: false
    add_column :live_results, :is_4_pad, :boolean, default: false, null: false
  end
end
