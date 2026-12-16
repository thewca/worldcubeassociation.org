# frozen_string_literal: true

class AddAnchorsToWcifRevisions < ActiveRecord::Migration[8.1]
  def change
    change_table :wcif_revisions, bulk: true do |t|
      t.string :anchor_name, after: :oauth_application_id
      # A revision number, not a foreign key, so a revision still shows which revision it was restored from after that one is pruned.
      t.integer :restored_from_revision_number, after: :anchor_name
    end

    create_table :wcif_anchor_history_entries do |t|
      t.references :wcif_revision, null: false, foreign_key: true
      t.references :anchored_by, null: false, foreign_key: { to_table: :users }
      t.string :action, null: false
      t.string :anchor_name

      t.timestamps
    end
  end
end
