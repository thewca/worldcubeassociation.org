# frozen_string_literal: true

class CreateLiveRecords < ActiveRecord::Migration[8.1]
  def change
    create_table :live_records do |t|
      t.references :live_result, null: false, foreign_key: { on_delete: :cascade }
      t.string :record_type, null: false
      t.integer :record_scope, null: false
      t.integer :value, null: false
      t.references :event, type: :string, null: false, foreign_key: true
      t.references :country, type: :string, null: false, foreign_key: true
      t.references :continent, type: :string, null: false, foreign_key: true
      t.index %i[event_id record_type record_scope]
      t.timestamps
    end
  end
end
