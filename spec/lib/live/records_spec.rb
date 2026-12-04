# frozen_string_literal: true

require "rails_helper"

RSpec.describe Live::Records do
  let(:competition) { create(:competition, :registration_open, event_ids: %w[333]) }
  let(:scoretaker) { create(:user) }
  let(:registration) { create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "US"), event_ids: %w[333]) }
  let(:other_registration) { create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "US"), event_ids: %w[333]) }
  let(:round) { create(:round, competition: competition, event_id: "333", format_id: "a", number: 1, total_number_of_rounds: 1) }
  let(:standing_record_result) { create(:result, event_id: "333") }

  before do
    { national: 1000, continental: 800, world: 500 }.each do |record_scope, value|
      create(:regional_record, result: standing_record_result, event_id: "333", country_id: "USA", record_scope: record_scope, value: value)
    end
  end

  def enter_result(registration, value, into_round: round)
    live_result = into_round.live_results.find_by(registration: registration) || into_round.create_empty_live_result(registration.id)
    attempts = (1..5).map { { attempt_number: it, value: value } }
    UpdateLiveResultJob.perform_now(live_result, attempts, scoretaker.id)
    live_result.reload
  end

  it "marks a result that beats the standing national record" do
    live_result = enter_result(registration, 900)

    expect(live_result.single_record_tag).to eq "NR"
    expect(live_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national")
  end

  it "marks a world record with every narrower scope" do
    live_result = enter_result(registration, 400)

    expect(live_result.single_record_tag).to eq "WR"
    expect(live_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national", "continental", "world")
  end

  it "marks a continental record with the national scope too" do
    live_result = enter_result(registration, 700)

    expect(live_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national", "continental")
  end

  it "does not mark a result that does not beat the standing record" do
    live_result = enter_result(registration, 1100)

    expect(live_result.single_record_tag).to eq "PR"
    expect(live_result.live_records.where(record_type: "single")).to be_empty
  end

  it "takes the record away from a worse result in the same round" do
    first_result = enter_result(registration, 900)
    enter_result(other_registration, 850)

    expect(first_result.reload.single_record_tag).to eq "PR"
    expect(first_result.live_records.where(record_type: "single")).to be_empty
  end

  context "with two rounds" do
    let(:round) { create(:round, competition: competition, event_id: "333", format_id: "a", number: 1, total_number_of_rounds: 2) }
    let!(:second_round) do
      create(:round, competition: competition, event_id: "333", format_id: "a", number: 2, total_number_of_rounds: 2,
                     participation_source: round, participation_condition: ResultConditions::Ranking.new(scope: "single", value: 8))
    end

    it "keeps the record of an earlier round when a later round beats it" do
      first_round_result = enter_result(registration, 900)
      second_round_result = enter_result(other_registration, 850, into_round: second_round)

      expect(first_round_result.reload.single_record_tag).to eq "NR"
      expect(second_round_result.single_record_tag).to eq "NR"
    end

    it "does not mark a later round result that is worse than an earlier round's live record" do
      enter_result(registration, 850)

      expect(enter_result(other_registration, 900, into_round: second_round).single_record_tag).not_to eq "NR"
    end
  end

  it "gives the record back to the next best result in the round when the record is edited away" do
    record_result = enter_result(registration, 850)
    other_result = enter_result(other_registration, 900)

    enter_result(registration, 950)

    expect(record_result.reload.single_record_tag).to eq "PR"
    expect(other_result.reload.single_record_tag).to eq "NR"
  end

  it "gives the record back to the next best result in the round when the record is cleared" do
    record_result = enter_result(registration, 850)
    other_result = enter_result(other_registration, 900)

    record_result.update!(best: 0, average: 0, single_record_tag: nil, average_record_tag: nil)

    expect(record_result.live_records).to be_empty
    expect(other_result.reload.single_record_tag).to eq "NR"
  end

  it "counts live records from other competitions as standing records" do
    other_competition = create(:competition, :registration_open, event_ids: %w[333])
    other_competition_registration = create(:registration, :accepted, competition: other_competition, user: create(:user, country_iso2: "US"), event_ids: %w[333])
    other_competition_round = create(:round, competition: other_competition, event_id: "333", format_id: "a", number: 1, total_number_of_rounds: 1)
    enter_result(other_competition_registration, 850, into_round: other_competition_round)

    expect(enter_result(registration, 900).single_record_tag).to eq "PR"
  end

  it "removes the live records of a competition when its results are posted" do
    enter_result(registration, 900)

    expect { CompetitionResultsImport.post_results(competition, scoretaker) }.to change(LiveRecord, :count).to(0)
  end
end
