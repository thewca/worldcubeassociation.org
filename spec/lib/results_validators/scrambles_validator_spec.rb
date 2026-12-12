# frozen_string_literal: true

require 'rails_helper'

RV = ResultsValidators
SV = RV::ScramblesValidator

RSpec.describe SV do
  context "on InboxResult and Result" do
    let!(:competition1) { create(:competition, :past, event_ids: %w[333oh 333mbf]) }
    let!(:competition2) { create(:competition, :past, event_ids: %w[222 333bf 333mbf]) }
    let!(:competition3) { create(:competition, :past, event_ids: ["333fm"]) }

    # The idea behind this variable is the following: the validator can be applied
    # on either a particular model for given competition ids, or on a set of results.
    # We simply want to check it has the expected behavior on all the possible cases.
    let(:validator_args) do
      [InboxResult, Result].flat_map do |model|
        [
          { competition_ids: [competition1.id, competition2.id, competition3.id], model: model },
          { results: model.where(competition_id: [competition1.id, competition2.id, competition3.id]), model: model },
        ]
      end
    end

    context "Scramble" do
      let(:round_333oh) { create(:round, competition: competition1, event_id: "333oh") }
      let(:round_222) { create(:round, competition: competition2, event_id: "222") }
      let(:round_333bf) { create(:round, competition: competition2, event_id: "333bf", format_id: "5") }

      # Triggers:
      # MISSING_SCRAMBLES_FOR_ROUND_ERROR
      # MISSING_SCRAMBLES_FOR_COMPETITION_ERROR
      # MISSING_SCRAMBLES_FOR_GROUP_ERROR
      # MBLD_SCRAMBLES_WARNING
      it "matches Result" do
        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, competition: competition1, event_id: "333oh", round: round_333oh)
          create(result_kind, competition: competition2, event_id: "222", round: round_222)
          create(result_kind, :blind_bo5, competition: competition2, round: round_333bf)
        end

        expected_errors = [
          RV::ValidationError.new(SV::MISSING_SCRAMBLES_FOR_ROUND_ERROR,
                                  :scrambles, competition2.id,
                                  round_id: "333bf-f"),
        ]

        # Scrambles are shared between InboxResult and Result
        create_scramble_set(5, round: round_333oh)
        create_scramble_set(5, round: round_222)

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.warnings).to be_empty
          expect(sv.errors).to match_array(expected_errors)
        end
      end

      it "matches the competition's data" do
        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, competition: competition1, event_id: "333oh", round: round_333oh)
          create(result_kind, :blind_bo5, competition: competition2, round: round_333bf)
        end

        create_scramble_set(4, round: round_333bf)

        expected_errors = [
          RV::ValidationError.new(SV::MISSING_SCRAMBLES_FOR_COMPETITION_ERROR,
                                  :scrambles, competition1.id,
                                  competition_id: competition1.id),
          RV::ValidationError.new(SV::MISSING_SCRAMBLES_FOR_GROUP_ERROR,
                                  :scrambles, competition2.id,
                                  round_id: "333bf-f", group_id: "A",
                                  actual: 4, expected: 5),
        ]

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.warnings).to be_empty
          expect(sv.errors).to match_array(expected_errors)
        end
      end

      it "correctly (in)validates scramble sets not matching" do
        round_333oh = create(:round, competition: competition1, event_id: "333oh", scramble_set_count: 2)

        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, competition: competition1, event_id: "333oh", round: round_333oh)
        end

        # Create three groups of scrambles:
        create_scramble_set(5, round: round_333oh, group_index: 0)
        create_scramble_set(5, round: round_333oh, group_index: 1)
        create_scramble_set(5, round: round_333oh, group_index: 2)

        expected_errors = [
          RV::ValidationError.new(SV::WRONG_NUMBER_OF_SCRAMBLE_SETS_ERROR,
                                  :scrambles, competition1.id,
                                  round_id: "333oh-f",
                                  actual: 3, expected: 2),
        ]

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.errors).to match_array(expected_errors)
          expect(sv.warnings).to be_empty
        end
      end

      it "correctly (in)validates multiple groups for 333fm" do
        round_333fm = create(:round, competition: competition3, event_id: "333fm", format_id: "m", scramble_set_count: 2)

        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, :fm, competition: competition3, round: round_333fm)
        end

        # Create two groups in fmc:
        create_scramble_set(3, round: round_333fm, group_index: 0)
        create_scramble_set(3, round: round_333fm, group_index: 1)

        expected_warnings = [
          RV::ValidationWarning.new(SV::MULTIPLE_FMC_GROUPS_WARNING,
                                    :scrambles, competition3.id,
                                    round_id: "333fm-f"),
        ]

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.warnings).to match_array(expected_warnings)
          expect(sv.errors).to be_empty
        end
      end

      it "correctly (in)validates multiple groups for 333mbf" do
        round_333mbf_1 = create(:round, competition: competition1, event_id: "333mbf", format_id: "3", scramble_set_count: 2)
        round_333mbf_2 = create(:round, competition: competition2, event_id: "333mbf", format_id: "3", scramble_set_count: 2)

        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, :mbf, competition: competition1, round: round_333mbf_1)
          create(result_kind, :mbf, competition: competition2, round: round_333mbf_2)
        end

        # Create two groups in multi: for attempt 1 they did 2 groups,
        # for the others they just did one.
        create_scramble_set(3, round: round_333mbf_1, group_index: 0)
        create_scramble_set(1, round: round_333mbf_1, group_index: 1)

        # Now for competition2, both groups have only two scrambles but the format
        # is bo3, so the round is missing scrambles.
        create_scramble_set(2, round: round_333mbf_2, group_index: 0)
        create_scramble_set(2, round: round_333mbf_2, group_index: 1)

        expected_errors = [
          RV::ValidationError.new(SV::MISSING_SCRAMBLES_FOR_MULTI_ERROR,
                                  :scrambles, competition2.id,
                                  round_id: "333mbf-f"),
        ]

        expected_warnings = [
          RV::ValidationWarning.new(SV::MBLD_SCRAMBLES_WARNING,
                                    :scrambles, competition1.id,
                                    round_id: "333mbf-f"),
          RV::ValidationWarning.new(SV::MBLD_SCRAMBLES_WARNING,
                                    :scrambles, competition2.id,
                                    round_id: "333mbf-f"),
        ]

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.warnings).to match_array(expected_warnings)
          expect(sv.errors).to match_array(expected_errors)
        end
      end

      it "warns for every 333mbf round" do
        round_333mbf = create(:round, competition: competition1, event_id: "333mbf", format_id: "3")

        [Result, InboxResult].each do |model|
          result_kind = model.model_name.singular.to_sym
          create(result_kind, :mbf, competition: competition1, round: round_333mbf)
        end

        create_scramble_set(3, round: round_333mbf)

        expected_warnings = [
          RV::ValidationWarning.new(SV::MBLD_SCRAMBLES_WARNING,
                                    :scrambles, competition1.id,
                                    round_id: "333mbf-f"),
        ]

        validator_args.each do |arg|
          sv = SV.new.validate(**arg)
          expect(sv.warnings).to match_array(expected_warnings)
          expect(sv.errors).to be_empty
        end
      end

      context "duplicate scrambles" do
        # Not part of `validator_args`: its scrambles only exist as already posted scrambles of another competition.
        let(:other_competition) { create(:competition, :past, event_ids: %w[222 333]) }
        let(:other_round_222) { create(:round, competition: other_competition, event_id: "222") }
        let(:other_round_333) { create(:round, competition: other_competition, event_id: "333") }

        it "warns about a scramble used twice within a competition" do
          create_results_for(round_333oh)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R U F"], round: round_333oh)

          expected_warnings = [
            RV::ValidationWarning.new(SV::DUPLICATE_SCRAMBLE_WITHIN_COMPETITION_WARNING,
                                      :scrambles, competition1.id,
                                      scramble_sets: "333oh-r1 A", count: 1),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "ignores trailing whitespace and letter case like the sanity checks do" do
          create_results_for(round_333oh)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "r u f  "], round: round_333oh)

          expected_warnings = [
            RV::ValidationWarning.new(SV::DUPLICATE_SCRAMBLE_WITHIN_COMPETITION_WARNING,
                                      :scrambles, competition1.id,
                                      scramble_sets: "333oh-r1 A", count: 1),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "sums up the scrambles that two scramble sets share in one warning" do
          create_results_for(round_333oh)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_333oh)
          create_scrambles(["R U F", "R U' F", "R U F'", "L U F", "L U' F"], round: round_333oh, group_index: 1)

          expected_warnings = [
            RV::ValidationWarning.new(SV::DUPLICATE_SCRAMBLE_WITHIN_COMPETITION_WARNING,
                                      :scrambles, competition1.id,
                                      scramble_sets: "333oh-r1 A, 333oh-r1 B", count: 3),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "warns about scrambles shared by two competitions in the validation, across 3x3x3 events" do
          create_results_for(round_333oh)
          create_results_for(round_333bf, :blind_bo5)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_333oh)
          create_scrambles(["R U F", "R U' F", "D L B", "D L' B", "D L B'"], round: round_333bf)

          expected_warnings = [
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition1.id,
                                      round_id: "333oh-r1", other_competition_id: competition2.id, count: 2),
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition2.id,
                                      round_id: "333bf-r1", other_competition_id: competition1.id, count: 2),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "finds scrambles shared by two competitions when looking them up in batches" do
          stub_const("#{SV}::SCRAMBLE_LOOKUP_BATCH_SIZE", 1)
          create_results_for(round_333oh)
          create_results_for(round_333bf, :blind_bo5)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_333oh)
          create_scrambles(["r u f", "R U' F", "D L B", "D L' B", "D L B'"], round: round_333bf)

          expected_warnings = [
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition1.id,
                                      round_id: "333oh-r1", other_competition_id: competition2.id, count: 2),
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition2.id,
                                      round_id: "333bf-r1", other_competition_id: competition1.id, count: 2),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "warns about 222 scrambles when at least 3 are shared with another competition" do
          create_results_for(round_222)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_222)
          ["R U F", "R U' F", "R U F'"].each do |scramble|
            create(:scramble, competition: other_competition, round: other_round_222, event_id: "222", scramble: scramble)
          end

          expected_warnings = [
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition2.id,
                                      round_id: "222-r1", other_competition_id: other_competition.id, count: 3),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end

        it "ignores 222 scrambles when fewer than 3 are shared with another competition" do
          create_results_for(round_222)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_222)
          ["R U F", "R U' F"].each do |scramble|
            create(:scramble, competition: other_competition, round: other_round_222, event_id: "222", scramble: scramble)
          end

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to be_empty
          end
        end

        it "counts shared 222 scrambles per event" do
          create_results_for(round_222)
          create_results_for(round_333bf, :blind_bo5)
          create_scrambles(["R U F", "R U' F", "R U F'", "R U' F'", "R2 U2 F2"], round: round_222)
          create_scrambles(["D L B", "D L' B", "D L B'", "D L' B'", "D2 L2 B2"], round: round_333bf)
          ["R U F", "R U' F"].each do |scramble|
            create(:scramble, competition: other_competition, round: other_round_222, event_id: "222", scramble: scramble)
          end
          create(:scramble, competition: other_competition, round: other_round_333, event_id: "333", scramble: "D L B")

          expected_warnings = [
            RV::ValidationWarning.new(SV::SCRAMBLES_USED_AT_OTHER_COMPETITION_WARNING,
                                      :scrambles, competition2.id,
                                      round_id: "333bf-r1", other_competition_id: other_competition.id, count: 1),
          ]

          validator_args.each do |arg|
            sv = SV.new.validate(**arg)
            expect(sv.warnings).to match_array(expected_warnings)
          end
        end
      end
    end
  end

  def create_scramble_set(n, round:, group_index: 0, **)
    group_letter = Scramble.prefix_for_index(group_index)

    matched_scr_set = create(:matched_scramble_set, round: round, ordered_index: group_index)

    1.upto(n) do |i|
      create(:scramble, scramble_num: i, competition: round.competition, round: round, group_id: group_letter, event_id: round.event_id, **)
      create(:matched_scramble, matched_scramble_set: matched_scr_set, ordered_index: i, **)
    end
  end

  def create_results_for(round, *traits)
    [Result, InboxResult].each do |model|
      create(model.model_name.singular.to_sym, *traits, competition: round.competition, event_id: round.event_id, round: round)
    end
  end

  def create_scrambles(scramble_strings, round:, group_index: 0)
    matched_scr_set = create(:matched_scramble_set, round: round, ordered_index: group_index)

    scramble_strings.each.with_index(1) do |scramble_string, scramble_num|
      create(:scramble, scramble: scramble_string, scramble_num: scramble_num, group_id: Scramble.prefix_for_index(group_index), competition: round.competition, round: round, event_id: round.event_id)
      create(:matched_scramble, scramble_string: scramble_string, matched_scramble_set: matched_scr_set, ordered_index: scramble_num - 1)
    end
  end
end
