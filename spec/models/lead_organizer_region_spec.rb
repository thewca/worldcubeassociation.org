# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LeadOrganizerRegion do
  it "accepts a country" do
    expect(LeadOrganizerRegion.new(region_id: "Canada")).to be_valid
  end

  it "accepts a continent" do
    expect(LeadOrganizerRegion.new(region_id: "_Oceania")).to be_valid
  end

  it "rejects an unknown region" do
    expect(LeadOrganizerRegion.new(region_id: "Atlantis")).to be_invalid_with_errors(region_id: ["is not included in the list"])
  end

  it "rejects a fictive multiple-countries region" do
    expect(LeadOrganizerRegion.new(region_id: "XA")).to be_invalid_with_errors(region_id: ["is not included in the list"])
  end

  it "rejects the fictive multiple-continents region" do
    expect(LeadOrganizerRegion.new(region_id: "_Multiple Continents")).to be_invalid_with_errors(region_id: ["is not included in the list"])
  end

  it "rejects a region that is already listed" do
    LeadOrganizerRegion.create!(region_id: "Canada")

    expect(LeadOrganizerRegion.new(region_id: "Canada")).to be_invalid_with_errors(region_id: ["has already been taken"])
  end
end
