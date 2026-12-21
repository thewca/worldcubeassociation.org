# frozen_string_literal: true

class CreateRegionalRecords < ActiveRecord::Migration[8.1]
  def change
    create_table :regional_records do |t|
      t.string :record_type, null: false
      t.references :result, null: false, foreign_key: { on_delete: :cascade }
      t.integer :value, null: false
      t.references :event, type: :string, foreign_key: true, index: false
      t.references :country, type: :string, foreign_key: true, index: false
      t.references :continent, type: :string, foreign_key: true, index: false
      t.date :record_date, null: false
      t.integer :record_scope, null: false
      t.index %i[event_id record_type record_scope]
      t.index %i[event_id record_scope]
      t.index %i[country_id record_scope]
      t.index %i[continent_id record_scope]
      t.timestamps
    end
  end
end
