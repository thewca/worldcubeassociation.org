# frozen_string_literal: true

class CreateRegionalRecords < ActiveRecord::Migration[8.1]
  def change
    create_table :regional_records do |t|
      t.string :record_type, null: false
      t.references :result, null: false, index: true, foreign_key: { on_delete: :cascade }
      t.integer :value, null: false
      t.references :event, type: :string, foreign_key: true, index: true
      t.references :country, type: :string, foreign_key: true, index: true
      t.references :continent, type: :string, foreign_key: true, index: true
      t.date :record_timestamp, null: false
      t.integer :record_scope, null: false, index: true
      t.index %i[event_id record_type record_scope]
      t.index %i[event_id record_scope]
      t.index %i[country_id record_scope]
      t.timestamps
    end
  end
end
