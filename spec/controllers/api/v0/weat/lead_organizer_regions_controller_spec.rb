# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Api::V0::Weat::LeadOrganizerRegionsController do
  let(:weat_member) { create(:user, :weat_member) }
  let(:canada_pilot) { { "Canada" => { "type" => "Country", "effective_date" => "2027-01-01" } } }

  def pilot_lead_organizer_in(regions)
    ServerSetting.create!(name: ServerSetting::LEAD_ORGANIZER_REGIONS, value: regions.to_json)
  end

  describe 'GET #index' do
    it "lists the pilot regions for a WEAT member" do
      pilot_lead_organizer_in(canada_pilot)
      sign_in weat_member

      get :index

      expect(response).to have_http_status :ok
      expect(response.parsed_body).to eq canada_pilot
    end

    it "lists no regions before the setting is written" do
      sign_in weat_member

      get :index

      expect(response.parsed_body).to eq({})
    end

    it "forbids users outside WEAT" do
      sign_in create(:user)

      get :index

      expect(response).to have_http_status :forbidden
    end

    it "forbids signed-out visitors" do
      get :index

      expect(response).to have_http_status :forbidden
    end
  end

  describe 'POST #create' do
    it "adds a country, creating the setting" do
      sign_in weat_member

      post :create, params: { region_id: "Canada", effective_date: "2027-01-01" }

      expect(response).to have_http_status :ok
      expect(ServerSetting.lead_organizer_regions).to eq canada_pilot
    end

    it "adds a continent next to the existing regions" do
      pilot_lead_organizer_in(canada_pilot)
      sign_in weat_member

      post :create, params: { region_id: "_Oceania", effective_date: "2027-02-01" }

      expect(ServerSetting.lead_organizer_regions).to eq canada_pilot.merge("_Oceania" => { "type" => "Continent", "effective_date" => "2027-02-01" })
      expect(response.parsed_body).to eq ServerSetting.lead_organizer_regions
    end

    it "rejects an unknown region" do
      sign_in weat_member

      post :create, params: { region_id: "_Multiple Continents", effective_date: "2027-01-01" }

      expect(response).to have_http_status :unprocessable_content
      expect(response.parsed_body["error"]).to eq "_Multiple Continents is not a country or continent"
      expect(ServerSetting.lead_organizer_regions).to eq({})
    end

    it "rejects an invalid effective date" do
      sign_in weat_member

      post :create, params: { region_id: "Canada", effective_date: "2027-13-01" }

      expect(response).to have_http_status :unprocessable_content
      expect(response.parsed_body["error"]).to eq "Effective date must be a date like 2027-01-01"
    end

    it "rejects a region that is already in the pilot" do
      pilot_lead_organizer_in(canada_pilot)
      sign_in weat_member

      post :create, params: { region_id: "Canada", effective_date: "2028-01-01" }

      expect(response).to have_http_status :unprocessable_content
      expect(response.parsed_body["error"]).to eq "Canada is already in the pilot"
      expect(ServerSetting.lead_organizer_regions).to eq canada_pilot
    end

    it "forbids users outside WEAT" do
      sign_in create(:user)

      post :create, params: { region_id: "Canada", effective_date: "2027-01-01" }

      expect(response).to have_http_status :forbidden
      expect(ServerSetting.lead_organizer_regions).to eq({})
    end
  end

  describe 'DELETE #destroy' do
    let!(:pilot_regions_setting) { pilot_lead_organizer_in(canada_pilot.merge("United Kingdom" => { "type" => "Country", "effective_date" => "2027-01-01" })) }

    it "removes a region" do
      sign_in weat_member

      delete :destroy, params: { id: "United Kingdom" }

      expect(response).to have_http_status :ok
      expect(ServerSetting.lead_organizer_regions).to eq canada_pilot
    end

    it "answers not found for a region outside the pilot" do
      sign_in weat_member

      delete :destroy, params: { id: "France" }

      expect(response).to have_http_status :not_found
      expect(ServerSetting.lead_organizer_regions.keys).to contain_exactly("Canada", "United Kingdom")
    end

    it "forbids users outside WEAT" do
      sign_in create(:user)

      delete :destroy, params: { id: "Canada" }

      expect(response).to have_http_status :forbidden
      expect(ServerSetting.lead_organizer_regions.keys).to contain_exactly("Canada", "United Kingdom")
    end
  end
end
