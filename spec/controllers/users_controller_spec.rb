# frozen_string_literal: true

require 'rails_helper'

RSpec.describe UsersController do
  describe "GET #edit" do
    let(:user) { create(:user_with_wca_id) }

    before { sign_in create :admin }

    it "populates user" do
      get :edit, params: { id: user.id }
      expect(assigns(:user)).to eq user
    end
  end

  describe "claim wca id" do
    let!(:person) { create(:person) }
    let!(:delegate) { create(:delegate) }
    let!(:user) { create(:user) }

    before :each do
      sign_in user
    end

    it "works" do
      expect(WcaIdClaimMailer).to receive(:notify_delegate_of_wca_id_claim).with(user).and_call_original
      expect do
        patch :update, params: { id: user, user: { claiming_wca_id: true, unconfirmed_wca_id: person.wca_id, delegate_id_to_handle_wca_id_claim: delegate.id, dob_verification: person.dob.strftime("%F") } }
      end.to change(enqueued_jobs, :size).by(1)
      new_user = assigns(:user)
      expect(new_user).to be_valid
      expect(user.reload.unconfirmed_wca_id).to eq person.wca_id
      expect(flash[:success]).to eq "Successfully claimed WCA ID #{person.wca_id}. Check your email, and wait for #{delegate.name} to approve it!"
      expect(response).to redirect_to profile_claim_wca_id_path
    end

    it "cannot claim wca id for another user" do
      other_user = create(:user)

      old_unconfirmed_wca_id = other_user.unconfirmed_wca_id
      patch :update, params: { id: other_user.id, user: { claiming_wca_id: true, unconfirmed_wca_id: person.wca_id, delegate_id_to_handle_wca_id_claim: delegate.id } }
      expect(other_user.unconfirmed_wca_id).to eq old_unconfirmed_wca_id
    end

    it "cannot claim wca id if already has a wca id" do
      other_person = create(:person)
      user.update!(wca_id: other_person.wca_id, name: other_person.name, country_iso2: other_person.country_iso2,
                   dob: other_person.dob, gender: other_person.gender)

      patch :update, params: { id: user, user: { claiming_wca_id: true, unconfirmed_wca_id: person.wca_id, delegate_id_to_handle_wca_id_claim: delegate.id } }
      new_user = assigns(:user)
      expect(new_user).not_to be_valid
      expect(user.reload.unconfirmed_wca_id).to be_nil
    end
  end

  describe "approve wca id claim" do
    let!(:delegate) { create(:delegate) }
    let(:person) { create(:person) }
    let(:user) { create(:user, unconfirmed_wca_id: person.wca_id, delegate_to_handle_wca_id_claim: delegate, dob_verification: person.dob) }

    before :each do
      sign_in delegate
    end

    it "does not allow updating wca_id directly via #update" do
      expect do
        patch :update, params: { id: user, user: { wca_id: user.unconfirmed_wca_id } }
      end.to raise_error(ActionController::ParameterMissing)
      expect(user.reload.wca_id).to be_nil
    end

    it "can set id to something not claimed via #assign_wca_id if the details match" do
      person2 = create(:person, name: user.name, country_id: user.country.id,
                                dob: user.dob, gender: user.gender)
      post :assign_wca_id, params: { userId: user.id, wcaId: person2.wca_id }, as: :json
      user.reload
      expect(user.wca_id).to eq person2.wca_id
      expect(user.unconfirmed_wca_id).to eq person.wca_id
      expect(user.delegate_to_handle_wca_id_claim).to eq delegate
    end

    it "can change claimed id" do
      person2 = create(:person)
      patch :update, params: { id: user, user: { unconfirmed_wca_id: person2.wca_id } }
      user.reload
      expect(user.unconfirmed_wca_id).to eq person2.wca_id
      expect(user.delegate_to_handle_wca_id_claim).to eq delegate
    end

    it "can clear claimed id" do
      create(:person)
      patch :update, params: { id: user, user: { unconfirmed_wca_id: "" } }
      user.reload
      expect(user.unconfirmed_wca_id).to be_nil
      expect(user.delegate_to_handle_wca_id_claim).to be_nil
    end
  end

  describe "editing user data" do
    let!(:user) { create(:user) }
    let!(:delegate) { create(:delegate) }

    context "recently authenticated" do
      it "user can change email" do
        sign_in user
        expect(user.confirmation_sent_at).to be_nil
        post :authenticate_user_for_sensitive_edit, params: { user: { password: "wca" } }
        patch :update, params: { id: user.id, user: { email: "newEmail@newEmail.com" } }
        user.reload
        expect(user.unconfirmed_email).to eq "newemail@newemail.com"
        expect(user.confirmation_sent_at).not_to be_nil
      end
    end

    context "not recently authenticated" do
      it "cannot change email" do
        sign_in user
        patch :update, params: { id: user.id, user: { email: "newEmail@newEmail.com" } }
        user.reload
        expect(user.unconfirmed_email).to be_nil
        expect(user.confirmation_sent_at).to be_nil
        expect(flash[:danger]).to eq I18n.t("users.edit.sensitive.identity_error")
      end
    end

    it "user can change name" do
      sign_in user
      patch :update, params: { id: user.id, user: { name: "Johnny 5" } }
      expect(user.reload.name).to eq "Johnny 5"
    end

    it "user can change his preferred events" do
      sign_in user
      patch :update, params: { id: user.id, user: { user_preferred_events_attributes: [{ event_id: "333" }, { event_id: "444" }, { event_id: "clock" }] } }
      expect(user.reload.preferred_events.map(&:id)).to eq %w[333 444 clock]
    end

    context "after creating a pending registration" do
      let!(:registration) { create(:registration, :pending, user: user) }

      it "user can change name" do
        sign_in user
        patch :update, params: { id: user.id, user: { name: "Johnny 5" } }
        expect(user.reload.name).to eq "Johnny 5"
      end
    end

    context "after having a registration deleted" do
      let!(:registration) { create(:registration, :cancelled, user: user) }

      it "user can change name" do
        sign_in user
        patch :update, params: { id: user.id, user: { name: "Johnny 5" } }
        expect(user.reload.name).to eq "Johnny 5"
      end
    end

    context "after registration is accepted for a competition" do
      let!(:registration) { create(:registration, :accepted, user: user) }

      it "user cannot change name" do
        sign_in user
        old_name = user.name
        expect do
          patch :update, params: { id: user.id, user: { name: "Johnny 5" } }
        end.to raise_error(ActionController::ParameterMissing, "param is missing or the value is empty or invalid: user")
        expect(user.reload.name).to eq old_name
      end

      it "delegate can still change name" do
        sign_in delegate
        patch :update, params: { id: user.id, user: { name: "Johnny 5" } }
        expect(user.reload.name).to eq "Johnny 5"
      end
    end
  end

  describe "DELETE #delete_avatar" do
    let(:user) { create(:user_with_wca_id) }
    let(:remover) { create(:user, :wrt_member) }
    let!(:avatar) { create(:user_avatar, user: user) }
    let(:reason) { "The avatar must not include text." }

    before { sign_in remover }

    it "enqueues a removal email with the acting user, avatar owner, and reason" do
      expect do
        delete :delete_avatar, params: { id: user.id, avatarId: avatar.id, reason: reason }
      end.to have_enqueued_mail(AvatarsMailer, :notify_user_of_avatar_removal).with(remover, user, reason, attached_avatar: nil).once

      expect(response).to have_http_status(:ok)
      expect(avatar.reload).to be_deleted
    end

    it "passes the avatar to the removal email when asked to include the picture" do
      expect do
        delete :delete_avatar, params: { id: user.id, avatarId: avatar.id, reason: reason, include_avatar_picture: true }
      end.to have_enqueued_mail(AvatarsMailer, :notify_user_of_avatar_removal).with(remover, user, reason, attached_avatar: avatar).once
    end
  end

  describe "avatar actions on another user" do
    let(:user) { create(:user_with_wca_id) }
    let!(:avatar) { create(:user_avatar, user: user) }

    context "when signed in as a regular user" do
      before { sign_in create(:user_with_wca_id) }

      it "cannot read the avatar data" do
        get :avatar_data, params: { id: user.id }

        expect(response).to redirect_to root_url
      end

      it "cannot upload an avatar" do
        expect do
          post :upload_avatar, params: {
            id: user.id,
            file: Rack::Test::UploadedFile.new('spec/support/logo.jpg', 'image/jpeg'),
            thumbnail: { x: 0, y: 0, width: 100, height: 100 }.to_json,
          }
        end.not_to change(UserAvatar, :count)

        expect(response).to redirect_to root_url
      end

      it "cannot change the avatar crop" do
        patch :update_avatar, params: { id: user.id, avatarId: avatar.id, thumbnail: { x: 10, y: 10, width: 50, height: 50 } }

        expect(response).to redirect_to root_url
        expect(avatar.reload.thumbnail_crop_x).to eq 0
      end

      it "cannot delete the avatar" do
        expect do
          delete :delete_avatar, params: { id: user.id, avatarId: avatar.id, reason: "Not allowed" }
        end.not_to have_enqueued_mail(AvatarsMailer, :notify_user_of_avatar_removal)

        expect(response).to redirect_to root_url
        expect(avatar.reload).not_to be_deleted
      end
    end

    context "when signed in as the user" do
      before { sign_in user }

      it "can upload an avatar" do
        expect do
          post :upload_avatar, params: {
            id: user.id,
            file: Rack::Test::UploadedFile.new('spec/support/logo.jpg', 'image/jpeg'),
            thumbnail: { x: 0, y: 0, width: 100, height: 100 }.to_json,
          }
        end.to change(UserAvatar, :count).by(1)

        expect(response).to have_http_status(:ok)
      end
    end
  end

  describe "GET #index" do
    before { sign_in create :admin }

    it "is injection safe" do
      get :index, params: { format: :json, sort: "country", order: "ASC -- HMM" }
      users = assigns(:users)
      sql = users.to_sql
      expect(sql).not_to match "HMM"
      expect(sql).to match(/order by .+ desc/i)
    end
  end

  describe "POST #acknowledge_cookies" do
    context 'not signed in' do
      it 'requires authentication' do
        post :acknowledge_cookies
        expect(response).to have_http_status :unauthorized
        response_json = response.parsed_body
        expect(response_json['ok']).to be false
      end
    end

    context 'signed in' do
      let!(:admin) { create(:admin, cookies_acknowledged: false) }

      before :each do
        sign_in admin
      end

      it "records acknowledgement and is idempotent" do
        expect(admin.reload.cookies_acknowledged).to be false
        post :acknowledge_cookies
        response_json = response.parsed_body
        expect(response_json['ok']).to be true
        expect(admin.reload.cookies_acknowledged).to be true

        # Do the same thing again. This shouldn't clear their cookies acknowledged
        # state.
        post :acknowledge_cookies
        response_json = response.parsed_body
        expect(response_json['ok']).to be true
        expect(admin.reload.cookies_acknowledged).to be true
      end
    end
  end

  describe 'POST #merge' do
    let(:user1) { create(:user, :wca_id) }
    let(:shared_attributes) { user1.attributes.symbolize_keys.slice(:name, :country_iso2, :gender, :dob) }
    let(:user2) { create(:user, :wca_id, shared_attributes) }

    context 'signed in as WRT member' do
      before :each do
        sign_in create :user, :wrt_member
      end

      it 'requires different people' do
        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user1.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge user with itself"
      end

      it 'requires at least one not to have WCA ID' do
        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge users with both having a WCA ID"
      end

      it 'requires same name' do
        user2.update!(wca_id: nil, name: "#{user1.name} Different") # Adding a suffix to make it different.

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge users with different details"
      end

      it 'requires same country' do
        user2.update!(wca_id: nil, country_iso2: Country.real.where.not(iso2: user1.country_iso2).sample.iso2)

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge users with different details"
      end

      it 'requires same gender' do
        user1.update!(gender: User::ALLOWABLE_GENDERS[0])
        user2.update!(wca_id: nil, gender: User::ALLOWABLE_GENDERS[1])

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge users with different details"
      end

      it 'requires same dob' do
        user2.update!(wca_id: nil, dob: user1.dob + 1.day)

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :bad_request
        parsed_body = response.parsed_body
        expect(parsed_body["error"]).to eq "Cannot merge users with different details"
      end

      context 'when both users are registered for the same competition' do
        # Neither user needs a WCA ID here, and user1 must not have one for the merge to be allowed.
        let(:user1) { create(:user) }

        it 'requires not having two active registrations for the same competition' do
          competition = create(:competition)
          user1_registration = create(:registration, :pending, user: user1, competition: competition)
          user2_registration = create(:registration, :accepted, user: user2, competition: competition)

          post :merge, params: {
            toUserId: user1.id,
            fromUserId: user2.id,
          }

          expect(response).to have_http_status :bad_request
          parsed_body = response.parsed_body
          expect(parsed_body["error"]).to eq "Both users are registered for #{competition.name}. One of the registrations needs to be cancelled or rejected " \
                                             "before the accounts can be merged. If you don't have access to this competition, please email its delegates."
          expect(user1_registration.reload.user).to eq user1
          expect(user2_registration.reload.user).to eq user2
          expect(user2.reload.wca_id).to be_present
        end

        it 'lists every competition both users are actively registered for' do
          competitions = create_list(:competition, 2)
          competitions.each do |competition|
            create(:registration, :accepted, user: user1, competition: competition)
            create(:registration, :pending, user: user2, competition: competition)
          end

          post :merge, params: {
            toUserId: user1.id,
            fromUserId: user2.id,
          }

          expect(response).to have_http_status :bad_request
          parsed_body = response.parsed_body
          expect(parsed_body["error"]).to include(*competitions.map(&:name))
          expect(parsed_body["error"]).to include "For each of these competitions"
        end

        it 'leaves a rejected registration of the merged user behind' do
          competition = create(:competition)
          user1_registration = create(:registration, :accepted, user: user1, competition: competition)
          user2_registration = create(:registration, :rejected, user: user2, competition: competition)

          post :merge, params: {
            toUserId: user1.id,
            fromUserId: user2.id,
          }

          expect(response).to have_http_status :ok
          expect(user1_registration.reload.user).to eq user1
          expect(user2_registration.reload.user).to eq user2
        end

        it 'swaps in the active registration when the kept user has a cancelled one' do
          competition = create(:competition)
          user1_registration = create(:registration, :cancelled, user: user1, competition: competition)
          user2_registration = create(:registration, :accepted, user: user2, competition: competition)

          post :merge, params: {
            toUserId: user1.id,
            fromUserId: user2.id,
          }

          expect(response).to have_http_status :ok
          expect(user2_registration.reload.user).to eq user1
          expect(user1_registration.reload.user).to eq user2
        end
      end

      it 'merges users' do
        user1.update!(wca_id: nil)
        user2_wca_id = user2.wca_id
        create(:user_role, :active, :wrc_member, user: user2)
        create(:competition, :past, delegates: [user2], organizers: [user2], announced_by: user2.id, results_posted_by: user2.id)

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :ok
        expect(user1.reload.wca_id).to eq user2_wca_id
        expect(user2.reload.wca_id).to be_nil
        expect(user1.roles.count).to eq 1
        expect(user2.roles.count).to eq 0
        expect(user1.competition_organizers.count).to eq 1
        expect(user1.competition_delegates.count).to eq 1
        expect(user1.competitions_announced.count).to eq 1
        expect(user1.competitions_results_posted.count).to eq 1
        expect(user2.competition_organizers.count).to eq 0
        expect(user2.competition_delegates.count).to eq 0
        expect(user2.competitions_announced.count).to eq 0
        expect(user2.competitions_results_posted.count).to eq 0
      end

      it 'updates corresponding result records during merge' do
        user1.update!(wca_id: nil)
        user2_wca_id = user2.wca_id

        comp1 = create(:competition, :past)
        reg1 = create(:registration, :accepted, user: user1, competition: comp1)
        result1 = create(:result, competition: comp1, person_id: reg1.registrant_id.to_s)

        comp2 = create(:competition, :past)
        reg2 = create(:registration, :accepted, user: user2, competition: comp2)
        result2 = create(:result, competition: comp2, person_id: reg2.registrant_id.to_s)

        post :merge, params: {
          toUserId: user1.id,
          fromUserId: user2.id,
        }

        expect(response).to have_http_status :ok
        expect(user1.reload.wca_id).to eq user2_wca_id
        expect(result1.reload.person_id).to eq user2_wca_id
        expect(result2.reload.person_id).to eq user2_wca_id
      end
    end
  end

  describe 'GET #show_for_merge' do
    let(:user) { create(:user) }

    it 'does not show user details to regular users' do
      sign_in create(:user)

      get :show_for_merge, params: { id: user.id }

      expect(response).to redirect_to root_url
    end

    it 'shows user details to WRT members' do
      sign_in create(:user, :wrt_member)

      get :show_for_merge, params: { id: user.id }

      expect(response).to have_http_status :ok
      expect(response.parsed_body["email"]).to eq user.email
    end
  end

  describe 'POST #update_user_data' do
    let(:user) { create(:user, wca_id: nil) }
    let(:admin) { create(:admin) }

    before :each do
      sign_in admin
    end

    it 'updates user data and matching newcomer results' do
      comp = create(:competition, :past)
      reg = create(:registration, :accepted, user: user, competition: comp)
      result = create(:result, competition: comp, person_id: reg.registrant_id.to_s, person_name: user.name, country_id: user.country.id)

      post :update_user_data, params: {
        id: user.id,
        name: "New Name",
        country_iso2: "FR",
      }

      expect(response).to have_http_status :ok
      expect(user.reload.name).to eq "New Name"
      expect(user.country_iso2).to eq "FR"
      expect(result.reload.person_name).to eq "New Name"
      expect(result.country_id).to eq "France"
    end
  end

  describe 'GET #show_for_edit' do
    let(:target_user) { create(:user_with_wca_id) }

    it 'forbids regular users' do
      sign_in create(:user)

      get :show_for_edit, params: { id: target_user.id }

      expect(response).to have_http_status :forbidden
      expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.not_permitted")
    end

    it 'forbids view-only staff who cannot edit any user' do
      sign_in create(:user, :board_member)

      get :show_for_edit, params: { id: target_user.id }

      expect(response).to have_http_status :forbidden
    end

    it 'returns user details including WCA ID fields and special account flag for delegates' do
      sign_in create(:delegate)

      get :show_for_edit, params: { id: target_user.id }

      expect(response).to have_http_status :ok
      parsed_body = response.parsed_body
      expect(parsed_body["id"]).to eq target_user.id
      expect(parsed_body["wca_id"]).to eq target_user.wca_id
      expect(parsed_body["dob"]).to eq target_user.dob.iso8601
      expect(parsed_body["dummy_account"]).to be false
      expect(parsed_body["is_special_account"]).to be false
    end

    it 'marks special accounts accurately' do
      special_user = create(:user, :banned)
      sign_in create(:delegate)

      get :show_for_edit, params: { id: special_user.id }

      expect(response).to have_http_status :ok
      expect(response.parsed_body["is_special_account"]).to be true
    end

    it 'raises RecordNotFound for unknown user' do
      sign_in create(:delegate)

      expect do
        get :show_for_edit, params: { id: 0 }
      end.to raise_error(ActiveRecord::RecordNotFound)
    end
  end

  describe 'POST #assign_wca_id' do
    let(:delegate) { create(:delegate) }
    let(:person) { create(:person) }
    let(:target_user) do
      create(:user, name: person.name, country_iso2: person.country_iso2,
                    dob: person.dob, gender: person.gender)
    end

    it 'forbids regular users' do
      sign_in create(:user)

      post :assign_wca_id, params: { userId: target_user.id, wcaId: person.wca_id }, as: :json

      expect(response).to have_http_status :forbidden
      expect(target_user.reload.wca_id).to be_nil
    end

    context 'when signed in as a delegate' do
      before { sign_in delegate }

      it 'assigns a matching WCA ID and returns the updated user' do
        post :assign_wca_id, params: { userId: target_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :ok
        expect(target_user.reload.wca_id).to eq person.wca_id
        expect(response.parsed_body["wca_id"]).to eq person.wca_id
      end

      it 'handles lowercase WCA ID input using the canonical person WCA ID' do
        post :assign_wca_id, params: { userId: target_user.id, wcaId: person.wca_id.downcase }, as: :json

        expect(response).to have_http_status :ok
        expect(target_user.reload.wca_id).to eq person.wca_id
      end

      it 'allows assigning a WCA ID currently held by a dummy account' do
        dummy_user = create(:dummy_user, wca_id: person.wca_id)

        post :assign_wca_id, params: { userId: target_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :ok
        expect(target_user.reload.wca_id).to eq person.wca_id
        expect(User.exists?(dummy_user.id)).to be false
      end

      it 'returns not_found when the WCA ID does not exist' do
        post :assign_wca_id, params: { userId: target_user.id, wcaId: "2099ZZZZ99" }, as: :json

        expect(response).to have_http_status :not_found
        expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.wca_id_not_found", wca_id: "2099ZZZZ99")
      end

      it 'fails if the user already has a WCA ID' do
        user_with_id = create(:user_with_wca_id)

        post :assign_wca_id, params: { userId: user_with_id.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :unprocessable_content
        expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.user_already_has_wca_id", wca_id: user_with_id.wca_id)
      end

      it 'fails if the WCA ID is already assigned to another non-dummy user' do
        other_user = create(:user_with_wca_id)

        post :assign_wca_id, params: { userId: target_user.id, wcaId: other_user.wca_id }, as: :json

        expect(response).to have_http_status :unprocessable_content
        expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.wca_id_already_assigned", wca_id: other_user.wca_id, user_id: other_user.id)
      end

      it 'forbids assigning a WCA ID to a special account' do
        special_user = create(:user, :banned, name: person.name, country_iso2: person.country_iso2,
                                              dob: person.dob, gender: person.gender)

        post :assign_wca_id, params: { userId: special_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :forbidden
        expect(special_user.reload.wca_id).to be_nil
      end

      it 'forbids assigning a WCA ID to a dummy account' do
        dummy_user = create(:dummy_user)

        post :assign_wca_id, params: { userId: dummy_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :forbidden
      end

      it 'returns unprocessable_content JSON when user details do not match person' do
        mismatched_user = create(:user, name: "Different Name")

        post :assign_wca_id, params: { userId: mismatched_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :unprocessable_content
        expect(response.parsed_body["error"]).to include(I18n.t("users.errors.must_match_person"))
      end
    end
  end

  describe 'POST #confirm_wca_id' do
    let!(:delegate) { create(:delegate) }
    let(:person) { create(:person) }
    let(:claiming_user) do
      create(:user, unconfirmed_wca_id: person.wca_id, delegate_to_handle_wca_id_claim: delegate, dob_verification: person.dob)
    end

    it 'forbids regular users' do
      sign_in create(:user)

      post :confirm_wca_id, params: { userId: claiming_user.id, wcaId: person.wca_id }, as: :json

      expect(response).to have_http_status :forbidden
      expect(claiming_user.reload.wca_id).to be_nil
    end

    context 'when signed in as a delegate' do
      before { sign_in delegate }

      it 'confirms the claimed WCA ID via JSON and returns the updated user' do
        post :confirm_wca_id, params: { userId: claiming_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :ok
        claiming_user.reload
        expect(claiming_user.wca_id).to eq person.wca_id
        expect(claiming_user.unconfirmed_wca_id).to be_nil
        expect(claiming_user.delegate_to_handle_wca_id_claim).to be_nil
        expect(response.parsed_body["wca_id"]).to eq person.wca_id
      end

      it 'confirms the claimed WCA ID via legacy HTML request and redirects' do
        post :confirm_wca_id, params: { userId: claiming_user.id, wcaId: person.wca_id }

        expect(response).to redirect_to edit_user_path(claiming_user)
        expect(claiming_user.reload.wca_id).to eq person.wca_id
      end

      it 'allows confirming a claim for a WCA ID held by a dummy account' do
        dummy_user = create(:dummy_user, wca_id: person.wca_id)

        post :confirm_wca_id, params: { userId: claiming_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :ok
        expect(claiming_user.reload.wca_id).to eq person.wca_id
        expect(User.exists?(dummy_user.id)).to be false
      end

      it 'rejects confirming a WCA ID that does not match unconfirmed_wca_id' do
        other_person = create(:person, name: claiming_user.name, country_id: claiming_user.country.id,
                                       dob: claiming_user.dob, gender: claiming_user.gender)

        post :confirm_wca_id, params: { userId: claiming_user.id, wcaId: other_person.wca_id }, as: :json

        expect(response).to have_http_status :unprocessable_content
        expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.wca_id_not_claimed", wca_id: other_person.wca_id)
        expect(claiming_user.reload.wca_id).to be_nil
        expect(claiming_user.unconfirmed_wca_id).to eq person.wca_id
      end

      it 'forbids confirming a WCA ID on a special account' do
        special_claiming_user = create(
          :user,
          :banned,
          unconfirmed_wca_id: person.wca_id,
          delegate_to_handle_wca_id_claim: delegate,
          dob_verification: person.dob,
        )

        post :confirm_wca_id, params: { userId: special_claiming_user.id, wcaId: person.wca_id }, as: :json

        expect(response).to have_http_status :forbidden
        expect(special_claiming_user.reload.wca_id).to be_nil
      end
    end
  end

  describe 'POST #clear_claim_wca_id' do
    let!(:delegate) { create(:delegate) }
    let(:person) { create(:person) }
    let(:claiming_user) do
      create(:user, unconfirmed_wca_id: person.wca_id, delegate_to_handle_wca_id_claim: delegate, dob_verification: person.dob)
    end

    it 'redirects regular users with an error flash' do
      sign_in create(:user)

      post :clear_claim_wca_id, params: { userId: claiming_user.id }

      expect(response).to redirect_to root_url
      expect(flash[:danger]).to eq I18n.t("users.errors.wca_id_actions.not_permitted")
      expect(claiming_user.reload.unconfirmed_wca_id).to eq person.wca_id
    end

    context 'when signed in as a delegate' do
      before { sign_in delegate }

      it 'clears the claim and redirects to edit user page' do
        post :clear_claim_wca_id, params: { userId: claiming_user.id }

        expect(response).to redirect_to edit_user_path(claiming_user)
        claiming_user.reload
        expect(claiming_user.unconfirmed_wca_id).to be_nil
        expect(claiming_user.delegate_to_handle_wca_id_claim).to be_nil
      end

      it 'forbids clearing claims on dummy accounts' do
        dummy_user = create(:dummy_user)

        post :clear_claim_wca_id, params: { userId: dummy_user.id }

        expect(response).to redirect_to edit_user_path(dummy_user)
        expect(flash[:danger]).to eq I18n.t("users.errors.wca_id_actions.dummy_account")
      end
    end
  end

  describe 'POST #unlink_wca_id' do
    let(:target_user) { create(:user_with_wca_id) }

    it 'forbids regular users' do
      sign_in create(:user)

      post :unlink_wca_id, params: { userId: target_user.id }, as: :json

      expect(response).to have_http_status :forbidden
      expect(target_user.reload.wca_id).not_to be_nil
    end

    context 'when signed in as a delegate' do
      before { sign_in create(:delegate) }

      it 'unlinks the WCA ID and returns the updated user' do
        post :unlink_wca_id, params: { userId: target_user.id }, as: :json

        expect(response).to have_http_status :ok
        expect(target_user.reload.wca_id).to be_nil
        expect(response.parsed_body["wca_id"]).to be_nil
      end

      it 'fails if the user does not have a WCA ID' do
        user_without_wca_id = create(:user)

        post :unlink_wca_id, params: { userId: user_without_wca_id.id }, as: :json

        expect(response).to have_http_status :unprocessable_content
        expect(response.parsed_body["error"]).to eq I18n.t("users.errors.wca_id_actions.user_has_no_wca_id")
      end

      it 'forbids unlinking a special account WCA ID' do
        special_user = create(:user_with_wca_id, :banned)

        post :unlink_wca_id, params: { userId: special_user.id }, as: :json

        expect(response).to have_http_status :forbidden
        expect(special_user.reload.wca_id).not_to be_nil
      end

      it 'forbids unlinking a dummy account WCA ID' do
        dummy_user = create(:dummy_user)

        post :unlink_wca_id, params: { userId: dummy_user.id }, as: :json

        expect(response).to have_http_status :forbidden
        expect(dummy_user.reload.wca_id).not_to be_nil
      end
    end
  end
end
