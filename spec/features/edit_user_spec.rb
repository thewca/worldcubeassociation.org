# frozen_string_literal: true

require "rails_helper"

RSpec.feature "Edit user", :js do
  let!(:admin) { create(:admin) }

  before { sign_in admin }

  scenario "renders the EditUserWcaId component for a user without a WCA ID" do
    newcomer = create(:user)

    visit edit_user_path(newcomer)

    expect(page).to have_text(I18n.t("users.edit.assign_wca_id"))
  end

  scenario "renders the EditUserWcaId component for a user with a WCA ID" do
    existing_user = create(:user_with_wca_id)

    visit edit_user_path(existing_user)

    expect(page).to have_text(existing_user.wca_id)
    expect(page).to have_text(I18n.t("users.edit.unlink_wca_id"))
  end

  scenario "renders the EditUserWcaId component for a user with an unconfirmed WCA ID claim" do
    delegate = create(:delegate)
    person = create(:person)
    claiming_user = create(:user, unconfirmed_wca_id: person.wca_id, delegate_to_handle_wca_id_claim: delegate, dob_verification: person.dob)

    visit edit_user_path(claiming_user)

    expect(page).to have_text(person.wca_id)
    expect(page).to have_text(I18n.t("users.edit.handle_claim"))
  end
end
