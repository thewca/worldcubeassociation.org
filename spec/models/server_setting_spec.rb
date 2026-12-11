# frozen_string_literal: true

require 'rails_helper'

RSpec.describe ServerSetting do
  context "parses timestamps" do
    it "doesn't mangle timezone information" do
      test_datetime = DateTime.current
      server_setting = ServerSetting.create!(name: 'some_test_setting', value: test_datetime.to_i)

      # 'Cheating' by converting to timestamp which takes away the pain of controlling the test environment's timezone
      expect(server_setting.as_datetime.to_i).to eq(test_datetime.to_i)
    end
  end

  context "staging OAuth login flag" do
    it "is on when the setting has never been written" do
      expect(ServerSetting.staging_oauth_login_enabled?).to be(true)
    end

    it "is off only once the setting is written as false" do
      setting = ServerSetting.create!(name: ServerSetting::STAGING_OAUTH_LOGIN, value: 'false')
      expect(ServerSetting.staging_oauth_login_enabled?).to be(false)

      setting.update!(value: 'true')
      expect(ServerSetting.staging_oauth_login_enabled?).to be(true)
    end
  end

  context "parses JSON" do
    it "returns the stored structure" do
      server_setting = ServerSetting.create!(name: 'some_json_setting', value: '[{"id":"Canada","type":"Country"}]')
      expect(server_setting.as_parsed_json).to eq([{ "id" => "Canada", "type" => "Country" }])
    end
  end

  context "Lead Organizer regions" do
    it "is empty when the setting has never been written" do
      expect(ServerSetting.lead_organizer_regions).to eq([])
    end

    it "reads the regions from the setting" do
      regions = [{ "id" => "_Oceania", "type" => "Continent", "effective_date" => "2027-01-01" }]
      ServerSetting.create!(name: ServerSetting::LEAD_ORGANIZER_REGIONS, value: regions.to_json)

      expect(ServerSetting.lead_organizer_regions).to eq(regions)
    end
  end

  context "parses booleans" do
    it "casts truthy values into actual boolean" do
      server_setting = ServerSetting.create!(name: 'dummy_true', value: '1')
      expect(server_setting.as_boolean).to be(true)

      server_setting.update!(value: 'true')
      expect(server_setting.as_boolean).to be(true)

      server_setting.update!(value: 'TRUE')
      expect(server_setting.as_boolean).to be(true)
    end

    it "casts false-y values into actual boolean" do
      server_setting = ServerSetting.create!(name: 'dummy_true', value: '0')
      expect(server_setting.as_boolean).to be(false)

      server_setting.update!(value: 'false')
      expect(server_setting.as_boolean).to be(false)

      server_setting.update!(value: 'FALSE')
      expect(server_setting.as_boolean).to be(false)
    end

    it "casts false-y values as being truthy" do
      server_setting = ServerSetting.create!(name: 'dummy_true', value: 'lol')
      expect(server_setting.as_boolean).to be(true)
    end
  end
end
