# frozen_string_literal: true

class AddCountryIso2IndexToCompetitionVenues < ActiveRecord::Migration[8.1]
  def change
    add_index :competition_venues, %i[country_iso2 competition_id]
  end
end
