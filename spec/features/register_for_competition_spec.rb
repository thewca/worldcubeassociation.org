# frozen_string_literal: true

require "rails_helper"

def reg_requirements_checkbox
  all(:css, "label[for='regRequirementsCheckbox']").last
end

def find_modal(&)
  all(:css, '.modal.visible', &).last
end

def within_modal(&)
  within(find_modal(&))
end

RSpec.feature "Registering for a competition", :js do
  let!(:user) { create(:user) }
  let!(:delegate) { create(:delegate) }
  let(:competition) { create(:competition, :registration_open, :visible, :editable_registrations, delegates: [delegate]) }

  context "signed in as user" do
    before :each do
      sign_in user
    end

    scenario "shows waiting list information" do
      create(:registration, :waiting_list, competition: competition)
      create(:registration, :waiting_list, user: user, competition: competition)
      create(:registration, :waiting_list, competition: competition)

      visit competition_register_path(competition)

      expect(page).to have_text(I18n.t('competitions.registration_v2.register.registration_status.waiting_list', waiting_list_position: 2))
    end

    scenario "only shows fields that are editable by a competitor" do
      create(:registration, user: user, competition: competition, administrative_notes: "👽")

      visit competition_register_path(competition)
      click_button "Update Registration"

      expect(page).to have_text(I18n.t('activerecord.attributes.registration.guests'))
      expect(page).to have_text(I18n.t('competitions.registration_v2.register.comment'))
      expect(page).to have_css("#events")

      expect(page).to have_no_text(I18n.t('activerecord.attributes.registration.administrative_notes'))
      expect(page).to have_no_text("👽")
      expect(page).to have_no_css('label[for="radio-status-cancelled"]')
    end

    scenario "User registers for a competition normally" do
      visit competition_register_path(competition)
      reg_requirements_checkbox.click
      click_button "Continue to next Step"
      click_button "checkbox-333"
      click_button "Register!"
      expect(page).to have_text("Your registration is processing...")
      perform_enqueued_jobs
      expect(page).to have_text("Your registration is pending approval by the organizers.")
      registration = competition.registrations.find_by(user_id: user.id)
      expect(registration).not_to be_nil
    end

    scenario "User registers for a competition with invalid information" do
      visit competition_register_path(competition)

      # First step: Accept registration requirements
      reg_requirements_checkbox.click
      click_button "Continue to next Step"

      # Leave Events selection empty by simply not interaction with it at all.

      click_button "Register!"

      # If registration works, the valid data will make the frontend skip to the next step
      #   which in this case (because there's no payment provider connected) would be to display
      #   the "your registration is processing" information. However, we expect that the registration is invalid,
      #   so the registration should be stuck at the "Register!" screen.
      expect(page).to have_text("Register!")

      # This error text roughly reads "must register for at least one event",
      #   which is what we expect because we never interacted with the events picker in the first place.
      expect(page).to have_text(I18n.t('registrations.errors.must_register'))

      # Expect there to be no registration. Note that this assumption doesn't care
      #   _why_ there is no registration found. It's enough to know that the registration wasn't successful.
      perform_enqueued_jobs

      registration = competition.registrations.find_by(user_id: user.id)
      expect(registration).to be_nil
    end

    scenario "User with preferred events goes to register page" do
      user.update_attribute :preferred_events, Event.where(id: %w[333 444 555])
      competition.update_attribute :events, Event.where(id: %w[444 555 666])

      visit competition_register_path(competition)
      reg_requirements_checkbox.click
      click_button "Continue to next Step"
      expect(find_by_id('checkbox-444')).to match_selector(".active")
      expect(find_by_id('checkbox-555')).to match_selector(".active")
      expect(find_by_id('checkbox-666')).not_to match_selector(".active")
    end

    context "editing registration" do
      let!(:registration) { create(:registration, user: user, competition: competition, guests: 0) }

      scenario "Users changes number of guests" do
        expect(registration.guests).to eq 0

        visit competition_register_path(competition)
        click_button "Update Registration"

        fill_in "guest-dropdown", with: "2"
        click_button "Update Registration"

        within_modal do
          click_button "Yes"
        end

        expect(page).to have_text("Updated registration")
        expect(registration.reload.guests).to eq 2
      end

      scenario "Users sets guests to an invalid number" do
        visit competition_register_path(competition)
        click_button "Update Registration"

        fill_in "guest-dropdown", with: "123"
        click_button "Update Registration"

        # The browser shows a validation for numeric inputs client-side.
        #   See the scenario "User registers for a competition with invalid guest info" for details.
        expect(page).to have_text("Update Registration")
      end
    end

    context "when registration is not currently open" do
      scenario "shows message about registration being past" do
        past_competition = create(:competition, :visible,
                                  use_wca_registration: true,
                                  registration_open: 1.week.ago,
                                  registration_close: Time.now.yesterday,
                                  starts: 1.month.from_now,
                                  ends: 1.month.from_now)

        visit competition_register_path(past_competition)

        expect(page).to have_text("Registration closed")
      end

      scenario "shows message about registration not yet being open" do
        future_competition = create(:competition, :visible,
                                    use_wca_registration: true,
                                    registration_open: 1.week.from_now,
                                    registration_close: 2.weeks.from_now,
                                    starts: 1.month.from_now,
                                    ends: 1.month.from_now)

        visit competition_register_path(future_competition)

        expect(page).to have_text("Registration will open in")
      end
    end

    context "with payments enabled" do
      let(:paid_competition) { create(:competition, :stripe_connected, :visible, :registration_open) }

      scenario "renders paid registrations" do
        create(:registration, :paid, user: user, competition: paid_competition)

        visit competition_register_path(paid_competition)
        find('.step', text: I18n.t('competitions.registration_v2.register.panel.payment.title')).click

        expect(page).to have_text("which fully covers the registration fees")
      end

      scenario "renders unpaid registrations and ask for payment" do
        create(:registration, user: user, competition: paid_competition)

        visit competition_register_path(paid_competition)

        expect(page).to have_button("Pay now!")
      end
    end
  end

  context "not signed in" do
    scenario "following sign in link on register page should redirect back to register page", js: false do
      visit competition_register_path(competition)

      within('#competition-data') do
        click_link("Sign in")
      end

      fill_in "Email or WCA ID", with: user.email
      fill_in "Password", with: user.password
      click_button "Sign in"

      expect(page).to have_current_path competition_register_url(competition)
    end
  end

  context "signed in as delegate" do
    let!(:registration) { create(:registration, user: user, competition: competition) }
    let(:delegate_registration) { create(:registration, :accepted, user: delegate, competition: competition) }

    before :each do
      sign_in delegate
    end

    scenario "updating registration" do
      visit edit_registration_path(registration)

      fill_in "guest-dropdown", with: 1
      click_button "Update Registration"

      within_modal do
        click_button "Yes"
      end

      expect(page).to have_text("Updated registration")
      expect(registration.reload.guests).to eq 1
    end

    scenario "shows the refund policy on the edit page" do
      paid_competition = create(
        :competition,
        :registration_open,
        :visible,
        :stripe_connected,
        delegates: [delegate],
        base_entry_fee_lowest_denomination: 1000,
        currency_code: "USD",
        refund_policy_percent: 90,
        refund_policy_limit_date: 2.weeks.from_now,
      )
      paid_registration = create(:registration, :paid, user: user, competition: paid_competition)

      visit edit_registration_path(paid_registration)

      expect(page).to have_text("The base registration fee for this competition is $10.00 (United States Dollar).")
      expect(page).to have_text("the competitor will be refunded 90% of their registration fee")
      expect(page).to have_text("Calculated refund amount: $9.00 (United States Dollar)")
    end

    scenario "updating his own registration" do
      # The expected '10' at the beginning here is a default value in the factory
      expect(delegate_registration.guests).to eq 10

      visit competition_register_path(competition)

      expect(page).to have_text("Your registration has been accepted.")
      click_button "Update Registration"

      fill_in "guest-dropdown", with: "2"
      click_button "Update Registration"

      within_modal do
        click_button "Yes"
      end

      expect(page).to have_text("Your registration has been accepted.")
      expect(delegate_registration.reload.guests).to eq 2
    end

    scenario "deleting registration" do
      visit edit_registration_path(registration)

      # SemUI render the actual radio inputs as `hidden` in CSS, so we have to take a detour via the label
      find('label[for="radio-status-cancelled"]').click
      click_button "Update Registration"

      within_modal do
        click_button "Yes"
      end

      expect(page).to have_text("Updated registration")
      expect(Registration.find_by(id: registration.id).cancelled?).to be true
    end
  end
end
