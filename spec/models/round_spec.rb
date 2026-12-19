# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Round do
  it "defines a valid Round" do
    round = build(:round)
    expect(round).to be_valid
  end

  context "format" do
    it "allows average of 5 for 333" do
      round = build(:round, event_id: "333", format_id: "a")
      expect(round).to be_valid
    end

    it "rejects mean of 3 for 333" do
      round = build(:round, event_id: "333", format_id: "m")
      expect(round).to be_invalid_with_errors(format: ["'m' is not allowed for '333'"])
    end
  end

  context "time limit" do
    let(:competition) { create(:competition, event_ids: %w[333 444bf 555bf]) }
    let(:round) { create(:round, competition: competition, event_id: "333") }
    let(:round_undef) { create(:round, competition: competition, event_id: "333", time_limit: nil) }

    let!(:four_blind_round) { create(:round, competition: competition, event_id: "444bf", format_id: "3") }
    let!(:five_blind_round) { create(:round, competition: competition, event_id: "555bf", format_id: "3") }

    it "supports undefined time limit" do
      expect(round_undef.time_limit).to eq(TimeLimit::UNDEF_TL)
      expect(round_undef.time_limit_to_s).to eq ""
    end

    it "defaults to 10 minutes" do
      expect(round.time_limit).to eq(TimeLimit.new(centiseconds: 10.minutes.in_centiseconds, cumulative_round_ids: []))
      expect(round.time_limit_to_s).to eq "10:00.00"
    end

    it "set to 5 minutes" do
      round.update!(time_limit: TimeLimit.new(centiseconds: 5.minutes.in_centiseconds, cumulative_round_ids: ["333-r1"]))
      expect(round.time_limit.centiseconds).to eq 5.minutes.in_centiseconds
      expect(round.time_limit_to_s).to eq "5:00.00 cumulative"
    end

    it "set to 60 minutes shared between 444bf and 555bf" do
      four_blind_round.update!(time_limit: TimeLimit.new(centiseconds: 5.minutes.in_centiseconds, cumulative_round_ids: %w[444bf-r1 555bf-r1]))
      expect(four_blind_round.time_limit.centiseconds).to eq 5.minutes.in_centiseconds
      expect(four_blind_round.time_limit_to_s).to eq "5:00.00 total for 4x4x4 Blindfolded Final and 5x5x5 Blindfolded Final"
    end
  end

  context "cutoff" do
    context "timed event" do
      let(:round) { create(:round, event_id: "333") }

      it "defaults to nil" do
        expect(round.cutoff).to be_nil
        expect(round.cutoff_to_s).to eq ""
      end

      it "2 attempts to break 50 seconds" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 2, attempt_result: 50 * 100))
        expect(round.cutoff.number_of_attempts).to eq 2
        expect(round.cutoff.attempt_result).to eq 50 * 100
        expect(round.cutoff_to_s).to eq "2 attempts to get < 50.00"
      end

      it "1 attempt to break 43 seconds" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 1, attempt_result: 43 * 100))
        expect(round.cutoff_to_s).to eq "1 attempt to get < 43.00"
      end

      it "times over 1 minute" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 3, attempt_result: 63 * 100))
        expect(round.cutoff_to_s).to eq "3 attempts to get < 1:03.00"
      end

      it "fractions of a second" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 3, attempt_result: 6343))
        expect(round.cutoff_to_s).to eq "3 attempts to get < 1:03.43"
      end
    end

    context "fmc" do
      let(:round) { create(:round, event_id: "333fm", format_id: "m") }

      it "defaults to nil" do
        expect(round.cutoff).to be_nil
        expect(round.cutoff_to_s).to eq ""
      end

      it "1 attempt to get 30 moves or better" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 1, attempt_result: 30))
        expect(round.cutoff_to_s).to eq "1 attempt to get < 30 moves"
      end
    end

    context "multibld" do
      let(:round) { create(:round, event_id: "333mbf", format_id: "3") }

      it "defaults to nil" do
        expect(round.cutoff).to be_nil
        expect(round.cutoff_to_s).to eq ""
      end

      it "1 attempt to get 4 points or better" do
        round.update!(cutoff: Cutoff.new(number_of_attempts: 1, attempt_result: SolveTime.points_to_multibld_attempt(4)))
        expect(round.cutoff_to_s).to eq "1 attempt to get > 4 points"
      end
    end
  end

  context "cutoff compared to the time limit" do
    let(:one_minute_cutoff) { Cutoff.new(number_of_attempts: 2, attempt_result: 1.minute.in_centiseconds) }

    it "is valid when the cutoff is below the time limit" do
      round = build(:round, event_id: "333", cutoff: one_minute_cutoff, time_limit: TimeLimit.new(centiseconds: 2.minutes.in_centiseconds))
      expect(round).to be_valid
    end

    it "is valid when the cutoff equals the time limit" do
      round = build(:round, event_id: "333", cutoff: one_minute_cutoff, time_limit: TimeLimit.new(centiseconds: 1.minute.in_centiseconds))
      expect(round).to be_valid
    end

    it "is invalid when the cutoff is greater than the time limit" do
      round = build(:round, event_id: "333", cutoff: one_minute_cutoff, time_limit: TimeLimit.new(centiseconds: 30.seconds.in_centiseconds))
      expect(round).to be_invalid_with_errors(cutoff: ["of 3x3x3 Cube Final (1:00.00) must not be greater than its time limit (30.00)"])
    end

    it "is invalid when the cutoff is greater than a cumulative time limit" do
      cumulative_time_limit = TimeLimit.new(centiseconds: 30.seconds.in_centiseconds, cumulative_round_ids: ["333-r1"])
      round = build(:round, event_id: "333", cutoff: one_minute_cutoff, time_limit: cumulative_time_limit)
      expect(round).to be_invalid_with_errors(cutoff: ["of 3x3x3 Cube Final (1:00.00) must not be greater than its time limit (30.00)"])
    end

    it "is valid when the time limit is undefined" do
      round = build(:round, event_id: "333", cutoff: one_minute_cutoff, time_limit: nil)
      expect(round).to be_valid
    end

    it "ignores events without a user-defined time limit" do
      # 30 moves would be "greater" than a 20 centisecond time limit if the comparison ran
      round = build(:round, event_id: "333fm", format_id: "m", cutoff: Cutoff.new(number_of_attempts: 1, attempt_result: 30), time_limit: TimeLimit.new(centiseconds: 20))
      expect(round).to be_valid
    end
  end

  context "participate from next round requirement" do
    it "defaults to nil" do
      first_round = create_rounds("333", count: 1).first

      expect(first_round.participation_condition).to be_nil
      expect(first_round.advancement_condition_to_desc).to be_nil
    end

    it "set to top 16" do
      first_round, second_round = create_rounds("333", count: 2)

      second_round.update!(participation_condition: ResultConditions::Ranking.new(scope: 'average', value: 16))
      expect(first_round.advancement_condition_to_desc).to eq "Top 16 advance to next round"
    end

    it "set to top 25%" do
      first_round, second_round = create_rounds("333", count: 2)

      second_round.update!(participation_condition: ResultConditions::Percent.new(scope: 'average', value: 25))
      expect(first_round.advancement_condition_to_desc).to eq "Top 25% advance to next round"
    end

    it "not allowed on initial round" do
      first_round, _second_round = create_rounds("333", count: 2)

      first_round.participation_condition = ResultConditions::Ranking.new(scope: 'average', value: 4)
      expect(first_round).to be_invalid_with_errors(participation_condition: ["cannot be set on an initial round"])
    end

    context "type attempt_result" do
      it "set to <= 3 minutes" do
        first_round, second_round = create_rounds("333", count: 2)

        second_round.update!(participation_condition: ResultConditions::ResultAchieved.new(scope: 'average', value: 3.minutes.in_centiseconds))
        expect(first_round.advancement_condition_to_desc).to eq "Average of 5 < 3:00.00 advances to next round"
      end

      it "set to <= 35 moves" do
        first_round, second_round = create_rounds("333fm", format_id: 'm', count: 2)

        second_round.update!(participation_condition: ResultConditions::ResultAchieved.new(scope: 'average', value: 35))
        expect(first_round.advancement_condition_to_desc).to eq "Mean of 3 < 35 moves advances to next round"
      end

      it "set to >= 6 points" do
        first_round, second_round = create_rounds("333mbf", format_id: '3', count: 2)

        second_round.update!(participation_condition: ResultConditions::ResultAchieved.new(scope: 'single', value: SolveTime.points_to_multibld_attempt(6)))
        expect(first_round.advancement_condition_to_desc).to eq "Best of 3 > 6 points advances to next round"
      end
    end
  end

  context "participation_source with previous rounds linked" do
    let(:competition) { create(:competition, event_ids: %w[333]) }
    let!(:linked) { create(:linked_round) }
    let!(:round1) { create(:round, number: 1, total_number_of_rounds: 3, competition: competition, linked_round: linked) }
    let!(:round2) { create(:round, number: 2, total_number_of_rounds: 3, competition: competition, linked_round: linked, participation_source: round1.competition_event) }
    let!(:round3) { create(:round, number: 3, total_number_of_rounds: 3, competition: competition, participation_source: linked) }

    it "is valid when referencing the linked round group" do
      expect(round3).to be_valid
    end

    it "is invalid when referencing a plain round instead of the linked round group" do
      round3.participation_source = round2
      expect(round3).to be_invalid_with_errors(participation_source_type: ["must be the linked round group when the previous rounds are linked"])
    end

    it "is valid when the previous rounds are not linked" do
      round1.update!(linked_round: nil)
      round2.update!(linked_round: nil)
      round3.participation_source = round2
      expect(round3).to be_valid
    end

    it "requires a participation source" do
      round3.participation_source = nil
      expect(round3).to be_invalid_with_errors(participation_source: ["must exist"])
    end
  end

  describe "#quitting_empties_round?" do
    let(:competition) { create(:competition, event_ids: %w[333]) }
    let(:registrations) { create_list(:registration, 2, :accepted, competition: competition, event_ids: %w[333]) }
    let!(:round1) { create(:round, number: 1, total_number_of_rounds: 2, competition: competition) }
    let!(:round2) { create(:round, number: 2, total_number_of_rounds: 2, competition: competition, participation_source: round1, participation_condition: ResultConditions::Percent.new(scope: "average", value: 50)) }

    it "is false for a first round even when every competitor quits" do
      registrations.each { create(:live_result, round: round1, registration: it) }

      expect(round1.quitting_empties_round?(registrations.map(&:id))).to be false
    end

    it "is true for a later round when every competitor quits" do
      registrations.each { create(:live_result, round: round2, registration: it) }

      expect(round2.quitting_empties_round?(registrations.map(&:id))).to be true
    end

    it "is false for a later round when some competitors remain" do
      registrations.each { create(:live_result, round: round2, registration: it) }

      expect(round2.quitting_empties_round?([registrations.first.id])).to be false
    end

    it "is false for the second round of a linked first round" do
      linked_competition = create(:competition, event_ids: %w[333])
      linked_registration = create(:registration, :accepted, competition: linked_competition, event_ids: %w[333])
      linked = create(:linked_round)
      linked_round1 = create(:round, number: 1, total_number_of_rounds: 2, competition: linked_competition, linked_round: linked)
      linked_round2 = create(:round, number: 2, total_number_of_rounds: 2, competition: linked_competition, linked_round: linked, participation_source: linked_round1.competition_event)
      create(:live_result, round: linked_round2, registration: linked_registration)

      expect(linked_round2.quitting_empties_round?([linked_registration.id])).to be false
    end
  end

  def create_rounds(event_id, count:, format_id: 'a')
    first_round = parent_round = create(:round, number: 1, format_id: format_id, event_id: event_id, total_number_of_rounds: count)
    remaining_rounds = (2..count).map do |number|
      parent_round = create(:round, number: number, format_id: format_id, competition_event: first_round.competition_event, total_number_of_rounds: count, participation_source: parent_round)
    end
    [first_round] + remaining_rounds
  end
end
