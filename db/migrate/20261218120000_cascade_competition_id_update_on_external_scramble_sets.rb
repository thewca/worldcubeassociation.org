# frozen_string_literal: true

class CascadeCompetitionIdUpdateOnExternalScrambleSets < ActiveRecord::Migration[8.1]
  def change
    remove_foreign_key :external_scramble_sets, :competitions
    add_foreign_key :external_scramble_sets, :competitions, on_update: :cascade
  end
end
