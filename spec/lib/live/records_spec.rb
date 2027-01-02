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

  def wcif_result(registration, value, ranking)
    {
      "personId" => registration.registrant_id,
      "ranking" => ranking,
      "attempts" => [{ LiveAttempt.wcif_result_field(Competition::WCIF_STABLE_VERSION) => value }] * 5,
      "best" => value,
      "average" => value,
    }
  end

  def live_result_of(registration)
    round.live_results.find_by!(registration: registration)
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

    it "keeps the earlier round's record when it is edited after a later round set a better one" do
      enter_result(registration, 850)
      enter_result(other_registration, 800, into_round: second_round)

      expect(enter_result(registration, 840).single_record_tag).to eq "NR"
    end

    it "does not mark a later round result that is worse than an earlier round's live record" do
      enter_result(registration, 850)

      expect(enter_result(other_registration, 900, into_round: second_round).single_record_tag).not_to eq "NR"
    end

    it "gives the record to a later round result when the earlier round's record is edited away" do
      enter_result(registration, 850)
      second_round_result = enter_result(other_registration, 900, into_round: second_round)

      enter_result(registration, 950)

      expect(second_round_result.reload.single_record_tag).to eq "NR"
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

  it "counts equalling the standing record as a record" do
    expect(enter_result(registration, 1000).single_record_tag).to eq "NR"
  end

  it "marks every result that ties for the best in the round" do
    enter_result(registration, 900)
    enter_result(other_registration, 900)

    expect([live_result_of(registration), live_result_of(other_registration)].map(&:single_record_tag)).to all(eq "NR")
  end

  it "does not mark DNFs" do
    live_result = enter_result(registration, SolveTime::DNF_VALUE)

    expect(live_result.live_records).to be_empty
    expect(live_result.single_record_tag).to be_nil
  end

  it "computes average records independently of single records" do
    live_result = enter_result(registration, 1100)

    expect(live_result.single_record_tag).to eq "PR"
    expect(live_result.average_record_tag).to eq "WR"
  end

  it "keeps the record tag when the same attempts are submitted again" do
    enter_result(registration, 900)

    expect(enter_result(registration, 900).single_record_tag).to eq "NR"
  end

  context "with competitors from different countries in the same round" do
    let(:canadian_registration) { create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "CA"), event_ids: %w[333]) }

    it "gives each country its own national record" do
      enter_result(registration, 900)
      canadian_result = enter_result(canadian_registration, 950)

      expect(live_result_of(registration).single_record_tag).to eq "NR"
      expect(canadian_result.single_record_tag).to eq "NR"
    end

    it "does not give a continental record to a national record that a neighbour beat in the same round" do
      us_result = enter_result(registration, 750)
      canadian_result = enter_result(canadian_registration, 700)

      expect(us_result.reload.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national")
      expect(canadian_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national", "continental")
    end
  end

  it "removes the live records of a round when it is cleared" do
    live_result = enter_result(registration, 900)

    round.clear_round!(scoretaker)

    expect(live_result.live_records).to be_empty
  end

  it "removes the live records of a round when it is closed" do
    enter_result(registration, 900)

    expect { round.close_round!(scoretaker) }.to change(LiveRecord, :count).to(0)
  end

  context "when results are synced from WCIF" do
    it "marks the records of the synced results" do
      round.load_live_results!([wcif_result(registration, 900, 1), wcif_result(other_registration, 950, 2)], scoretaker)

      expect(live_result_of(registration).single_record_tag).to eq "NR"
      expect(live_result_of(other_registration).single_record_tag).to be_nil
    end

    it "gives the record to the next best result when the record holder is removed by the sync" do
      round.load_live_results!([wcif_result(registration, 900, 1), wcif_result(other_registration, 950, 2)], scoretaker)
      round.load_live_results!([wcif_result(other_registration, 950, 1)], scoretaker)

      expect(live_result_of(other_registration).single_record_tag).to eq "NR"
      expect(LiveRecord.where(record_type: "single").pluck(:value)).to contain_exactly(950)
    end
  end

  context "with an event that has no records yet" do
    let(:competition) { create(:competition, :registration_open, event_ids: %w[333 444]) }
    let(:new_event_round) { create(:round, competition: competition, event_id: "444", format_id: "a", number: 1, total_number_of_rounds: 1) }
    let(:new_event_registration) { create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "US"), event_ids: %w[444]) }
    let(:canadian_registration) { create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "CA"), event_ids: %w[444]) }

    it "marks the best result as a world record" do
      live_result = enter_result(new_event_registration, 5000, into_round: new_event_round)

      expect(live_result.single_record_tag).to eq "WR"
      expect(live_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national", "continental", "world")
    end

    it "marks a worse result from another country only as a national record" do
      enter_result(new_event_registration, 5000, into_round: new_event_round)
      canadian_result = enter_result(canadian_registration, 6000, into_round: new_event_round)

      expect(canadian_result.live_records.where(record_type: "single").pluck(:record_scope)).to contain_exactly("national")
    end
  end

  it "removes the live records of a competition when its results are posted" do
    enter_result(registration, 900)

    expect { CompetitionResultsImport.post_results(competition, scoretaker) }.to change(LiveRecord, :count).to(0)
  end

  describe ".recent" do
    def recent_single_records
      described_class.recent(1.day.ago.to_date).filter(&:record_type_single?)
    end

    it "lists a result once with its widest record" do
      live_result = enter_result(registration, 400)

      expect(recent_single_records.map { [it.live_result, it.record_scope] }).to eq [[live_result, "world"]]
    end

    context "with two rounds" do
      let(:round) { create(:round, competition: competition, event_id: "333", format_id: "a", number: 1, total_number_of_rounds: 2) }
      let!(:second_round) do
        create(:round, competition: competition, event_id: "333", format_id: "a", number: 2, total_number_of_rounds: 2,
                       participation_source: round, participation_condition: ResultConditions::Ranking.new(scope: "single", value: 8))
      end

      it "lists only the best value of a record that was broken twice" do
        enter_result(registration, 900)
        second_round_result = enter_result(other_registration, 850, into_round: second_round)

        expect(recent_single_records.map(&:live_result)).to eq [second_round_result]
      end

      it "lists a record that was beaten by a wider record of the same region only with its remaining scope" do
        ca_registration = create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "CA"), event_ids: %w[333])
        ca_result = enter_result(ca_registration, 700)
        us_result = enter_result(other_registration, 400, into_round: second_round)

        expect(recent_single_records.map { [it.live_result, it.record_tag] }).to eq [[us_result, "WR"], [ca_result, "NR"]]
      end
    end

    it "lists records of different regions separately" do
      us_result = enter_result(registration, 900)
      ca_registration = create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "CA"), event_ids: %w[333])
      ca_result = enter_result(ca_registration, 950)

      expect(recent_single_records.map(&:live_result)).to contain_exactly(us_result, ca_result)
    end

    it "lists the most recent records of a scope first" do
      us_result = enter_result(registration, 900)
      ca_registration = create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "CA"), event_ids: %w[333])
      travel 1.minute
      ca_result = enter_result(ca_registration, 950)

      expect(recent_single_records.map(&:live_result)).to eq [ca_result, us_result]
    end

    it "does not list records of competitions that started before the given date" do
      enter_result(registration, 900)

      expect(described_class.recent(competition.start_date + 1.day)).to be_empty
    end
  end
end
