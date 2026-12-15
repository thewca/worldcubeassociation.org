# frozen_string_literal: true

class Create4PadConciseResults < ActiveRecord::Migration[8.1]
  def up
    # rubocop:disable Rails/BulkChangeTable
    # Separate statements keep ADD COLUMN instant; bulk would rebuild the whole lookup table.
    add_column :regional_records_lookup, :is_4_pad, :boolean, default: false, null: false
    remove_index :regional_records_lookup, name: "concise_single_speedup"
    remove_index :regional_records_lookup, name: "concise_average_speedup"
    add_index :regional_records_lookup, %i[person_id country_id event_id competition_reg_year best result_id is_4_pad], name: "concise_single_speedup"
    add_index :regional_records_lookup, %i[person_id country_id event_id competition_reg_year average result_id is_4_pad], name: "concise_average_speedup"
    # rubocop:enable Rails/BulkChangeTable
    execute "CREATE TABLE concise_single_results_4_pad LIKE concise_single_results"
    execute "CREATE TABLE concise_average_results_4_pad LIKE concise_average_results"
  end

  def down
    drop_table :concise_average_results_4_pad
    drop_table :concise_single_results_4_pad
    # rubocop:disable Rails/BulkChangeTable
    remove_index :regional_records_lookup, name: "concise_single_speedup"
    remove_index :regional_records_lookup, name: "concise_average_speedup"
    remove_column :regional_records_lookup, :is_4_pad
    add_index :regional_records_lookup, %i[person_id country_id event_id competition_reg_year best result_id], name: "concise_single_speedup"
    add_index :regional_records_lookup, %i[person_id country_id event_id competition_reg_year average result_id], name: "concise_average_speedup"
    # rubocop:enable Rails/BulkChangeTable
  end
end
