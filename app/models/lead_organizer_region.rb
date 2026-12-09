# frozen_string_literal: true

# A country or continent where competitions name a Lead Organizer.
# WEAT extends this list region by region until the Lead Organizer role is rolled out everywhere.
class LeadOrganizerRegion < ApplicationRecord
  REGION_IDS = (Country::WCA_COUNTRY_IDS + Continent::REAL_CONTINENT_IDS).freeze

  validates :region_id, inclusion: { in: REGION_IDS }, uniqueness: true
end
