# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API v1 Results Records" do
  let(:german) { create(:person, country_id: "Germany", gender: "m") }
  let(:french) { create(:person, country_id: "France", gender: "f") }

  describe "GET #index" do
    it "is reachable without logging in" do
      get api_v1_results_records_path

      expect(response).to be_successful
    end

    context "with the current view" do
      let!(:old_world_record) { create(:regional_record, result: create(:result, person: french, best: 1000)) }
      let!(:world_record) { create(:regional_record, result: create(:result, person: german, best: 900)) }
      let!(:world_record_average) { create(:regional_record, record_type: :average, result: create(:result, person: french, best: 1100, average: 1200)) }

      it "returns only the standing record per event and type" do
        get api_v1_results_records_path

        expect(response.parsed_body.pluck("id")).to contain_exactly(world_record.id, world_record_average.id)
      end

      it "keeps every record tied for the standing value" do
        tied_world_record = create(:regional_record, result: create(:result, person: french, best: 900))

        get api_v1_results_records_path

        expect(response.parsed_body.pluck("id")).to contain_exactly(world_record.id, tied_world_record.id, world_record_average.id)
      end

      it "only returns standing records held by the given gender" do
        get api_v1_results_records_path(gender: "f")

        expect(response.parsed_body.pluck("id")).to contain_exactly(world_record_average.id)
        expect(response.parsed_body.pluck("id")).not_to include(old_world_record.id)
      end

      it "filters by event" do
        other_event_record = create(:regional_record, result: create(:result, event_id: "222", person: german, best: 200, competition: create(:competition, event_ids: ["222"])))

        get api_v1_results_records_path(event_id: "222")

        expect(response.parsed_body.pluck("id")).to contain_exactly(other_event_record.id)
      end
    end

    context "with the history view" do
      let!(:old_world_record) { create(:regional_record, result: create(:result, person: french, best: 1000), record_date: Date.new(2020, 1, 1)) }
      let!(:world_record) { create(:regional_record, result: create(:result, person: german, best: 900), record_date: Date.new(2021, 1, 1)) }

      it "returns every record, newest first" do
        get api_v1_results_records_path(view: "history")

        expect(response.parsed_body.pluck("id")).to eq [world_record.id, old_world_record.id]
      end

      it "returns the records set by the given gender" do
        get api_v1_results_records_path(view: "history", gender: "f")

        expect(response.parsed_body.pluck("id")).to contain_exactly(old_world_record.id)
      end
    end

    context "with a region" do
      let!(:german_national_record) { create(:regional_record, record_scope: :national, result: create(:result, person: german, best: 900)) }
      let!(:french_national_record) { create(:regional_record, record_scope: :national, result: create(:result, person: french, best: 800)) }
      let!(:european_record) { create(:regional_record, record_scope: :continental, result: create(:result, person: french, best: 800)) }

      it "returns the national records of a country by its ISO2 code" do
        get api_v1_results_records_path(region: "DE")

        expect(response.parsed_body.pluck("id")).to contain_exactly(german_national_record.id)
      end

      it "returns the continental records of a continent" do
        get api_v1_results_records_path(region: "_Europe")

        expect(response.parsed_body.pluck("id")).to contain_exactly(european_record.id)
      end

      it "does not return national or continental records for the world" do
        get api_v1_results_records_path(region: "world")

        expect(response.parsed_body).to be_empty
      end
    end

    it "rejects an unknown region" do
      get api_v1_results_records_path(region: "Atlantis")

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["json_property"]).to eq "region"
    end

    it "rejects an unknown view" do
      get api_v1_results_records_path(view: "mixed")

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["json_property"]).to eq "view"
    end

    it "rejects an unknown gender" do
      get api_v1_results_records_path(gender: "Female")

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["json_property"]).to eq "gender"
    end

    describe "include_results" do
      let!(:world_record) { create(:regional_record, result: create(:result, person: german, best: 900)) }

      it "does not include the result by default" do
        get api_v1_results_records_path

        expect(response.parsed_body.first.keys).to contain_exactly("id", "event_id", "record_type", "value", "record_date", "result_id")
      end

      it "includes the record-setting result when asked to" do
        get api_v1_results_records_path(include_results: true)

        result_json = response.parsed_body.first["result"]
        expect(result_json).to include("id" => world_record.result_id, "name" => german.name, "country_iso2" => "DE", "best" => 900)
      end
    end
  end
end
