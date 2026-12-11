# frozen_string_literal: true

class ServerSetting < ApplicationRecord
  self.primary_key = "name"

  TEST_VIDEO_ID_NAME = 'TEST_wc2025_video_url'
  LIVE_VIDEO_ID_NAME = 'wc2025_video_url'
  STAGING_OAUTH_LOGIN = 'staging_oauth_login_enabled'
  LEAD_ORGANIZER_REGIONS = 'lead_organizer_regions'

  # Staging normally replaces the password form with an OAuth handoff to the
  # production site. Absent the setting the handoff stays on, so staging keeps
  # behaving as it does today; set it to false there to exercise the real form.
  def self.staging_oauth_login_enabled?
    setting = find_by(name: STAGING_OAUTH_LOGIN)
    setting.nil? || setting.as_boolean
  end

  # The countries and continents piloting the Lead Organizer role, stored as a JSON array like
  # [{ "id": "_Oceania", "type": "Continent", "effective_date": "2027-01-01" }]
  def self.lead_organizer_regions
    find_by(name: LEAD_ORGANIZER_REGIONS)&.as_parsed_json || []
  end

  def as_datetime
    Time.at(self.value.to_i).to_datetime
  end

  def as_parsed_json
    JSON.parse(self.value)
  end

  def as_boolean
    # ActiveRecord yields non-regular boolean values as TRUE
    ActiveRecord::Type::Boolean.new.cast self.value
  end
end
