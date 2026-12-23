# frozen_string_literal: true

require "rails_helper"

RSpec.feature "Competition events management" do
  before :each do
    # Enable CSRF protection just for these tests.
    # See https://blog.tomoyukikashiro.me/post/test-csrf-in-feature-test-using-capybara/
    allow_any_instance_of(ActionController::Base).to receive(:protect_against_forgery?).and_return(true)
  end

  context "FTO scoretaking software" do
    let(:scoretaking_software) { :wca_live }
    let(:competition) do
      create(:competition, starts: Competition::FTO_INTRODUCTION_DATE, event_ids: [], scoretaking_software: scoretaking_software)
    end

    background do
      sign_in create(:admin)
      visit "/competitions/#{competition.id}/events/edit"
    end

    scenario "adds FTO when using WCA Live", :js do
      within_event_panel("fto") do
        click_button "Add event"
      end
      select_from_ui(find_event_panel("fto"), "selectRoundCount", "1 round")
      save_events_react

      expect(competition.reload.event_ids).to eq(%w[fto])
    end

    context "with external scoretaking" do
      let(:scoretaking_software) { :external }

      scenario "adds FTO", :js do
        within_event_panel("fto") do
          click_button "Add event"
        end
        select_from_ui(find_event_panel("fto"), "selectRoundCount", "1 round")
        save_events_react

        expect(competition.reload.event_ids).to eq(%w[fto])
      end
    end
  end

  context "unconfirmed competition" do
    let(:competition) { create(:competition, event_ids: [], qualification_results: true, qualification_results_reason: "Because I need them for testing!") }

    background do
      sign_in create(:admin)
      visit "/competitions/#{competition.id}/events/edit"

      within_event_panel("333") do
        click_button "Add event"
      end
      select_from_ui(find_event_panel("333"), "selectRoundCount", "1 round")

      save_events_react
      competition.reload
    end

    scenario "adds 1 round of 333", :js do
      expect(competition.events.map(&:id)).to match_array %w[333]
    end

    scenario "remove event", :js do
      within_event_panel("333") do
        click_button "Remove event"
      end

      within_modal do
        click_button "Yes"
      end

      save_events_react

      expect(competition.reload.events.map(&:id)).to eq []
    end

    # This feature set is notorious for randomly failing.
    # This may be due to our clumsy react component, or to our clumsy js driver.
    # Regardless, it's annoying to restart a whole travis job just for that,
    # so we set the retry attempts to 3.
    feature 'change round attributes' do
      let(:comp_event_333) { competition.competition_events.find_by(event_id: "333") }
      let(:round_333_1) { comp_event_333.rounds.first }

      scenario "close with unsaved changes prompts user before discarding changes", :js do
        find_round("333", 1).click_button("timeLimit")

        modal = find_modal
        modal.find_field(type: 'text').fill_in with: "4:00.00"
        modal.click_button "Close"

        # Modal asking to discard changes.
        within_modal do
          click_button "Yes"
        end

        # Now that we discarded that change, try opening the modal again and check what value is shown.
        find_round("333", 1).click_button("timeLimit")

        within_modal do
          expect(page).to have_text "Competitors have 10 minutes for each of their solves."
        end
      end

      scenario "change scramble group count to 42", :js do
        within_round("333", 1) { fill_in "scrambleSetCount", with: "42" }
        save_events_react
        expect(round_333_1.reload.scramble_set_count).to eq 42
      end

      scenario "change time limit to 5 minutes", :js do
        find_round("333", 1).click_button("timeLimit")

        modal = find_modal
        modal.find_field(type: 'text').fill_in with: "5:00.00"
        modal.click_button "Ok"

        save_events_react

        expect(round_333_1.reload.time_limit_to_s).to eq "5:00.00"
      end

      scenario "change cutoff to best of 2 in 2 minutes", :js do
        find_round("333", 1).click_button("cutoff")

        modal = find_modal
        select_from_ui(modal, "cutoffFormat", "Best of 2")
        modal.find("div.field", text: "Result").find("input").fill_in with: "2:00.00"
        modal.click_button "Ok"

        save_events_react

        expect(round_333_1.reload.cutoff_to_s).to eq "2 attempts to get < 2:00.00"
      end

      scenario "change advancement condition to top 12 people", :js do
        # Add a second round of 333 so we can set an advancement condition on round 1.
        event_panel = find_event_panel("333")
        select_from_ui(event_panel, "selectRoundCount", "2 rounds")

        find_round("333", 1).click_button('advancementCondition')

        modal = find_modal
        select_from_ui(modal, "advancementType", "Ranking")
        modal.find(:css, "input[type='number'][label='Ranking']").fill_in with: "12"
        modal.click_button "Ok"

        save_events_react

        expect(round_333_1.reload.advancement_condition_to_desc).to eq "Top 12 advance to next round"
      end

      scenario "cannot reduce to 1 round while using a dual round", :js do
        event_panel = find_event_panel("333")
        select_from_ui(event_panel, "selectRoundCount", "2 rounds")

        find_round("333", 1).click_button('advancementCondition')

        modal = find_modal
        select_from_ui(modal, "advancementType", "Dual Round")
        modal.click_button "Ok"

        expect(page).to have_no_css(".modal-open")
        select_from_ui(event_panel, "selectRoundCount", "1 round")

        expect(event_panel).to have_text "Cannot reduce number of rounds while using Dual Rounds. Please change the advancement condition first."
        expect(event_panel).to have_css("[name='round-2']")
      end

      scenario "warns while the rounds of a Dual Round have different settings", :js do
        select_from_ui(find_event_panel("333"), "selectRoundCount", "2 rounds")

        find_round("333", 1).click_button("advancementCondition")
        modal = find_modal
        select_from_ui(modal, "advancementType", "Dual Round")
        modal.click_button "Ok"

        warning = "All rounds of a Dual Round must have the same format, cutoff, and time limit"
        expect(find_event_panel("333")).to have_no_text(warning)

        [1, 2].each do |round_number|
          find_round("333", round_number).click_button("timeLimit")
          modal = find_modal
          modal.find_field(type: 'text').fill_in with: "5:00.00"
          modal.click_button "Ok"

          expect(find_event_panel("333")).to have_text(warning) if round_number == 1
        end

        expect(find_event_panel("333")).to have_no_text(warning)
        save_events_react

        expect(comp_event_333.reload.rounds.map(&:time_limit_to_s)).to eq ["5:00.00", "5:00.00"]
      end

      scenario "change qualification time to any result", :js do
        find_event_panel("333").find("[name='qualification']").click

        qualification_date = 7.days.from_now.to_date

        modal = find_modal
        select_from_ui(modal, "qualificationResultType", "Single")
        select_from_ui(modal, "qualificationType", "Any result")

        modal.find("div.field", text: "Qualification Window Deadline")
             .find("input")
             .fill_in with: qualification_date.strftime('%m/%d/%Y')

        modal.click_button "Ok"

        save_events_react
        comp_event_333.reload

        expect(comp_event_333.qualification_to_s).to eq "Any single solve"
        expect(comp_event_333.qualification_latest_date).to eq qualification_date
      end
    end
  end

  context "confirmed competition" do
    let!(:competition) { create(:competition, :future, :confirmed, event_ids: %w[222 444]) }

    scenario "delegate cannot add events", :js do
      sign_in competition.delegates.first
      visit "/competitions/#{competition.id}/events/edit"
      within_event_panel("333") do
        expect(find_button("Add event", disabled: true)).to be
      end
    end

    scenario "delegate cannot remove events", :js do
      sign_in competition.delegates.first
      visit "/competitions/#{competition.id}/events/edit"
      within_event_panel("222") do
        expect(find_button("Remove event", disabled: true)).to be
      end
    end

    scenario "board member can add events", :js do
      sign_in create(:user, :board_member)
      visit "/competitions/#{competition.id}/events/edit"
      within_event_panel("333") do
        click_button "Add event"
      end
      save_events_react

      expect(competition.reload.events.map(&:id)).to match_array %w[222 333 444]
    end

    scenario "board member can remove events", :js do
      sign_in create(:user, :board_member)
      visit "/competitions/#{competition.id}/events/edit"

      within_event_panel("444") do
        click_button "Remove event"
      end

      within_modal do
        click_button "Yes"
      end

      save_events_react

      expect(competition.reload.events.map(&:id)).to match_array %w[222]
    end

    context "even admin cannot create inconsistent competition state" do
      let(:comp_event_222) { competition.competition_events.find_by(event_id: "222") }

      scenario "by deleting main event", :js do
        sign_in create(:admin)
        visit "/competitions/#{competition.id}/events/edit"

        within_event_panel("222") do
          click_button "Remove event"
        end

        within_modal do
          click_button "Yes"
        end

        # The alert that is expected here implies the 400 error message
        #   (which is displayed in an alert in our current frontend)
        accept_alert do
          save_events_react(wait_for_completion: false)
        end

        expect(competition.reload.events.map(&:id)).to match_array %w[222 444]
      end

      scenario "by inserting a qualification when they were not originally applied for", :js do
        sign_in create(:admin)
        visit "/competitions/#{competition.id}/events/edit"

        expect(find_event_panel("222").find(:css, '[name="qualification"].disabled')).to be
      end
    end
  end

  context "competition with results posted" do
    let!(:competition) { create(:competition, :confirmed, :visible, :past, :results_posted, event_ids: Event.where(id: '333')) }
    let(:competition_event) { competition.competition_events.find_by(event_id: "333") }

    scenario "delegate cannot update events", :js do
      create(:round, number: 2, format_id: 'a', competition_event: competition_event, total_number_of_rounds: 2)
      sign_in competition.delegates.first
      visit "/competitions/#{competition.id}/events/edit"

      expect(find_event_panel("333").find('[name="selectRoundCount"].disabled')).to be

      round = find_round("333", 1)

      expect(round).to have_css("div[name='format'].disabled")
      expect(round).to have_field('scrambleSetCount', disabled: true)
      expect(round).to have_button('timeLimit', disabled: true)
      expect(round).to have_button('cutoff', disabled: true)
      expect(round).to have_button('advancementCondition', disabled: true)
    end

    scenario "board member can update events", :js do
      sign_in create(:user, :board_member)
      visit "/competitions/#{competition.id}/events/edit"

      event_panel = find_event_panel("333")
      select_from_ui(event_panel, "selectRoundCount", "2 rounds")
      save_events_react

      expect(competition_event.reload.rounds.length).to eq 2
    end
  end
end

def find_event_panel(event_id, &)
  find(:css, ".event-panel.event-#{event_id}", &)
end

def find_round(event_id, round_number, &)
  find_event_panel(event_id).find(:css, "[name='round-#{round_number}']", &)
end

def within_event_panel(event_id, &)
  within(:css, ".event-panel.event-#{event_id}", &)
end

def within_round(event_id, round_number, &)
  within_event_panel(event_id) do
    within(:css, "[name='round-#{round_number}']", &)
  end
end

def find_modal(&)
  all(:css, '.modal.visible', &).last
end

def within_modal(&)
  within(find_modal(&))
end

def save_events_react(wait_for_completion: true)
  # Wait for the modal to be hidden.
  expect(page).to have_no_css(".modal-open")
  first(:button, "save your changes!", visible: :visible).click
  # Wait for ajax to complete.
  expect(page).to have_no_text("You have unsaved changes") if wait_for_completion
end

def select_from_ui(parent, name, option)
  field = parent.find(:css, "div[name='#{name}']")
  field.click
  field.find(:css, "div[role='option']", text: option).click
end
