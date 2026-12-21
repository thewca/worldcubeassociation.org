# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API Rankings" do
  describe "GET /api/v0/results/rankings/:event_id/:type" do
    it "returns single rankings" do
      get "/api/v0/results/rankings/333/single"

      expect(response).to be_successful
      expect(response.parsed_body).to include("rankings")
    end

    it "returns average rankings" do
      get "/api/v0/results/rankings/333/average"

      expect(response).to be_successful
      expect(response.parsed_body).to include("rankings")
    end

    it "rejects an unknown type" do
      get "/api/v0/results/rankings/333/best"

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["error"]).to eq "Unknown ranking type, must be one of: single, average"
    end

    it "does not run a query containing SQL from the type" do
      expect(DbHelper).not_to receive(:execute_cached_query)

      get "/api/v0/results/rankings/333/#{ERB::Util.url_encode('single_results UNION SELECT SLEEP(5) -- ')}"

      expect(response).to have_http_status(:unprocessable_content)
    end

    it "rejects a show value without a count" do
      expect(DbHelper).not_to receive(:execute_cached_query)

      get "/api/v0/results/rankings/333/single", params: { show: "persons" }

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["error"]).to eq "Unknown show value, must be '100 persons', '100 results' or 'by region'"
    end

    it "rejects is_4_pad for an event without 4-pad rankings" do
      get "/api/v0/results/rankings/333/single", params: { is_4_pad: true }

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["error"]).to eq "4-pad rankings are only available for: 222, clock, pyram, skewb"
    end

    context "with is_4_pad", :clean_db_with_truncation do
      let(:four_pad_competition) { create(:competition, event_ids: %w[222]).tap { it.update!(is_4_pad: true) } }
      let!(:four_pad_result) { create(:result, event_id: "222", best: 900, average: 1000, competition: four_pad_competition) }

      before do
        create(:result, event_id: "222", best: 700, average: 800)
        AuxiliaryDataComputation.compute_everything
        Rails.cache.clear
      end

      ["100 persons", "100 results", "by region"].each do |show|
        it "only returns 4-pad results when showing #{show}" do
          get "/api/v0/results/rankings/222/single", params: { show: show, is_4_pad: true }

          expect(response.parsed_body["rankings"].pluck("id").uniq).to eq [four_pad_result.id]
        end
      end

      it "only returns 4-pad results when showing 100 average results" do
        get "/api/v0/results/rankings/222/average", params: { show: "100 results", is_4_pad: true }

        expect(response.parsed_body["rankings"].pluck("id")).to eq [four_pad_result.id]
      end

      it "combines the 4-pad filter with region and gender filters" do
        get "/api/v0/results/rankings/222/average", params: { show: "100 results", is_4_pad: true, gender: "Male", region: four_pad_result.country.iso2 }

        expect(response.parsed_body["rankings"].pluck("id")).to eq [four_pad_result.id]
      end
    end
  end
end
