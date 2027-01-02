# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API Competitions" do
  let(:headers) { { "CONTENT_TYPE" => "application/json" } }

  describe "GET #index" do
    let!(:competition1) { create(:competition, :visible, starts: 1.week.from_now, name: "First 2019") }
    let!(:competition2) { create(:competition, :visible, starts: 1.week.from_now, name: "Second 2019") }
    let!(:competition3) { create(:competition, :visible, starts: 2.weeks.from_now, name: "Third 2019") }
    let!(:competition4) { create(:competition, :visible, starts: 3.weeks.from_now, name: "Fourth 2019") }

    it "orders competitions by date descending by default" do
      get api_v0_competitions_path, params: { start: 2.weeks.from_now }
      expect(response).to be_successful
      ids = response.parsed_body.pluck("id")
      expect(ids).to eq [competition4, competition3].map(&:id)
    end

    it "allows ordering by date ascending" do
      get api_v0_competitions_path, params: { start: 2.weeks.from_now, sort: "start_date" }
      expect(response).to be_successful
      ids = response.parsed_body.pluck("id")
      expect(ids).to eq [competition3, competition4].map(&:id)
    end

    it "allows ordering by multiple fields" do
      get api_v0_competitions_path, params: { sort: "start_date,name" }
      expect(response).to be_successful
      ids = response.parsed_body.pluck("id")
      expect(ids).to eq [competition1, competition2, competition3, competition4].map(&:id)
    end

    it "allows setting descending order" do
      get api_v0_competitions_path, params: { sort: "start_date,-name" }
      expect(response).to be_successful
      ids = response.parsed_body.pluck("id")
      expect(ids).to eq [competition2, competition1, competition3, competition4].map(&:id)
    end
  end

  describe "GET #results" do
    let!(:competition) { create(:competition, :visible) }
    let!(:result) { create(:result, competition: competition) }

    it "renders properly" do
      get api_v0_competition_results_path(competition)
      expect(response).to be_successful
      json = response.parsed_body
      expect(json[0]["id"]).to eq result.id
    end
  end

  describe "GET #scrambles" do
    let!(:competition) { create(:competition, :visible) }
    let!(:scramble) { create(:scramble, competition: competition) }

    it "renders properly" do
      get api_v0_competition_scrambles_path(competition)
      expect(response).to be_successful
      json = response.parsed_body
      expect(json[0]["id"]).to eq scramble.id
    end
  end

  describe "GET #competitors" do
    let!(:competition) { create(:competition, :visible) }
    let!(:result) { create(:result, competition: competition) }

    it "renders properly" do
      get api_v0_competition_competitors_path(competition)
      expect(response).to be_successful
      json = response.parsed_body
      expect(json[0]["class"]).to eq "person"
    end
  end

  describe "GET #registrations" do
    let!(:competition) { create(:competition, :visible) }
    let!(:accepted_registration) { create(:registration, :accepted, competition: competition) }
    let!(:pending_registration) { create(:registration, competition: competition) }

    it "renders properly" do
      get api_v0_competition_registrations_path(competition)
      expect(response).to be_successful
      json = response.parsed_body
      expect(json.pluck("id")).to eq [accepted_registration.id]
    end
  end

  describe "GET #event_psych_sheet", :clean_db_with_truncation do
    let!(:competition) { create(:competition, :visible, :registration_open, event_ids: %w[333 444]) }

    let!(:slow_user) { create(:user, :wca_id, name: "Slow Cuber") }
    let!(:fast_user) { create(:user, :wca_id, name: "Fast Cuber") }
    let!(:newcomer) { create(:user, name: "New Cuber") }

    before do
      [slow_user, newcomer, fast_user].each do |competitor|
        create(:registration, :accepted, competition: competition, user: competitor, event_ids: %w[333])
      end

      create(:ranks_single, person_id: fast_user.wca_id, rank: 20, event: "333")
      create(:ranks_average, person_id: fast_user.wca_id, rank: 10, event: "333")
      create(:ranks_single, person_id: slow_user.wca_id, rank: 5, event: "333")
      create(:ranks_average, person_id: slow_user.wca_id, rank: 50, event: "333")

      # Ranks in other events must not influence the 333 psych sheet
      create(:ranks_single, person_id: slow_user.wca_id, rank: 1, event: "444")
      create(:ranks_average, person_id: slow_user.wca_id, rank: 1, event: "444")
    end

    it "sorts by the recommended format with unranked competitors last" do
      get api_v0_competition_event_psych_sheet_path(competition, "333")
      expect(response).to be_successful

      psych_sheet = response.parsed_body
      expect(psych_sheet["sort_by"]).to eq "average"

      rankings = psych_sheet["sorted_rankings"]
      expect(rankings.pluck("user_id")).to eq [fast_user, slow_user, newcomer].map(&:id)
      expect(rankings.pluck("average_rank")).to eq [10, 50, nil]
      expect(rankings.pluck("single_rank")).to eq [20, 5, nil]
      expect(rankings.pluck("pos")).to eq [1, 2, nil]
    end

    it "supports sorting by the secondary result type" do
      get api_v0_competition_event_psych_sheet_path(competition, "333"), params: { sort_by: "single" }
      expect(response).to be_successful

      rankings = response.parsed_body["sorted_rankings"]
      expect(rankings.pluck("user_id")).to eq [slow_user, fast_user, newcomer].map(&:id)
    end
  end

  describe "GET #show_wcif" do
    let!(:competition) { create(:competition, :visible) }

    context "versioned access" do
      it "returns stable version by default" do
        get api_v0_competition_wcif_path(competition)
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["formatVersion"]).to eq Competition::WCIF_STABLE_VERSION
      end

      it "resolves lifecycle tags" do
        get api_v0_competition_wcif_lifecycle_path(competition, "latest")
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["formatVersion"]).to eq Competition::WCIF_VERSION_CATALOGUE[:latest]
      end

      it "complains about non-existent lifecycle tag" do
        get api_v0_competition_wcif_lifecycle_path(competition, "newest")
        expect(response).to have_http_status(:bad_request)
      end

      it "gives newest major version" do
        get api_v0_competition_wcif_version_path(competition, "1")
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["formatVersion"]).to eq "1.1"
      end

      it "gives specific SemVer version" do
        get api_v0_competition_wcif_version_path(competition, "1.1")
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["formatVersion"]).to eq "1.1"
      end

      it "complains about non-existent version" do
        get api_v0_competition_wcif_version_path(competition, "3")
        expect(response).to have_http_status(:bad_request)
      end
    end

    context "when not signed in" do
      it "allows access without confidential information" do
        get api_v0_competition_wcif_path(competition)
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["persons"][0].keys).not_to include "email"
        expect(response_json["persons"][0].keys).not_to include "birthdate"
      end
    end

    context "when signed in as not a competition manager" do
      before { sign_in create :user }

      it "allows access without confidential information" do
        get api_v0_competition_wcif_path(competition)
        expect(response).to have_http_status(:ok)
        response_json = response.parsed_body
        expect(response_json["persons"][0].keys).not_to include "email"
        expect(response_json["persons"][0].keys).not_to include "birthdate"
      end
    end

    context "when signed in as a competition manager" do
      before { sign_in competition.delegates.first }

      let!(:registration) do
        create(:registration, :accepted, competition: competition, user: competition.delegates.first)
      end

      it "returns confidential person data" do
        get api_v0_competition_wcif_path(competition)
        response_json = response.parsed_body
        expect(response_json["persons"][0].keys).to include "email"
        expect(response_json["persons"][0].keys).to include "birthdate"
      end

      it "returns people with all registrations statues" do
        create(:registration, :cancelled, competition: competition)
        create(:registration, :pending, competition: competition)
        get api_v0_competition_wcif_path(competition)
        response_json = response.parsed_body
        expect(response_json["persons"].length).to eq 4
      end
    end
  end

  describe "GET #show_wcif_public" do
    let!(:competition) { create(:competition, :visible) }
    let!(:registration) do
      create(:registration, :accepted, competition: competition, user: competition.delegates.first)
    end

    it "does not return confidential person data" do
      get api_v0_competition_wcif_lifecycle_path(competition, lifecycle_name: "public")
      response_json = response.parsed_body
      expect(response_json["persons"][0].keys).not_to include "email"
      expect(response_json["persons"][0].keys).not_to include "birthdate"
    end

    it "returns people with accepted registrations only" do
      create(:registration, :cancelled, competition: competition)
      create(:registration, :pending, competition: competition)
      get api_v0_competition_wcif_lifecycle_path(competition, lifecycle_name: "public")
      response_json = response.parsed_body
      expect(response_json["persons"].length).to eq 2
      expect(response_json["persons"][0]["registration"]["status"]).to eq "accepted"
    end

    context "even when signed in as a competition manager" do
      before { sign_in competition.delegates.first }

      it "does not return confidential person data" do
        get api_v0_competition_wcif_lifecycle_path(competition, lifecycle_name: "public")
        response_json = response.parsed_body
        expect(response_json["persons"][0].keys).not_to include "email"
        expect(response_json["persons"][0].keys).not_to include "birthdate"
      end

      it "returns people with accepted registrations only" do
        create(:registration, :cancelled, competition: competition)
        create(:registration, :pending, competition: competition)
        get api_v0_competition_wcif_lifecycle_path(competition, lifecycle_name: "public")
        response_json = response.parsed_body
        expect(response_json["persons"].length).to eq 2
        expect(response_json["persons"][0]["registration"]["status"]).to eq "accepted"
      end
    end
  end

  describe "PATCH #update_wcif" do
    context "when not signed in" do
      let(:competition) { create(:competition, :visible) }

      it "does not allow access" do
        patch api_v0_competition_update_wcif_path(competition)
        expect(response).to have_http_status(:unauthorized)
        response_json = response.parsed_body
        expect(response_json["error"]).to eq "Please log in"
      end
    end

    context "when signed in as not a competition manager" do
      let(:competition) { create(:competition, :visible) }

      before { sign_in create :user }

      it "does not allow access" do
        patch api_v0_competition_update_wcif_path(competition)
        expect(response).to have_http_status(:forbidden)
        response_json = response.parsed_body
        expect(response_json["error"]).to eq "Not authorized to manage competition"
      end
    end

    describe "events" do
      let!(:competition) { create(:competition, :future, :with_delegate, :with_organizer, :visible) }

      context "when signed in as a board member" do
        before { sign_in create :user, :board_member }

        it "updates the competition events of an unconfirmed competition" do
          patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
          expect(response).to be_successful
          expect(competition.reload.competition_events.find_by(event_id: "333").rounds.length).to eq 1
        end

        it "does not delete all rounds of an event if something is invalid" do
          create(:round, competition: competition, event_id: "333", number: 1)
          create(:round, competition: competition, event_id: "333", number: 2)
          competition.reload

          ce = competition.competition_events.find_by(event_id: "333")
          expect(ce.rounds.length).to eq 2
          wcif = create_wcif_with_events(%w[333])
          wcif[:events][0][:rounds][0][:format] = "invalidformat"
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          expect(response).to have_http_status(:bad_request)
          response_json = response.parsed_body
          expect(response_json["error"]).to eq "The property '#/events/0/rounds/0/format' value \"invalidformat\" did not match one of the following values: 1, 2, 3, 5, a, h, m"
          expect(competition.reload.competition_events.find_by(event_id: "333").rounds.length).to eq 2
        end

        context "confirmed competition" do
          let(:competition) { create(:competition, :future, :with_delegate, :with_organizer, :visible, :confirmed, event_ids: %w[222 333]) }

          it "can add events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333 333oh 222]).to_json, headers: headers
            expect(response).to have_http_status(:ok)
            expect(competition.reload.events.map(&:id)).to match_array %w[222 333 333oh]
          end

          it "can remove events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
            expect(response).to have_http_status(:ok)
            expect(competition.reload.events.map(&:id)).to match_array %w[333]
          end
        end

        context "competition with results posted" do
          let(:competition) { create(:competition, :past, :with_delegate, :with_organizer, :visible, :confirmed, :results_posted, event_ids: %w[222 333]) }

          it "allows adding rounds to an event" do
            competition.competition_events.find_by(event_id: "333").rounds.destroy_all
            expect(competition.competition_events.find_by(event_id: "333").rounds.length).to eq 0
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[222 333]).to_json, headers: headers
            expect(response).to be_successful
            expect(competition.competition_events.find_by(event_id: "333").rounds.length).to eq 1
          end
        end
      end

      context "when signed in as competition delegate" do
        before { sign_in competition.delegates.first }

        context "confirmed competition" do
          let!(:competition) { create(:competition, :future, :with_delegate, :with_organizer, :visible, :confirmed, event_ids: %w[222 333]) }

          it "allows adding rounds to an event" do
            competition.competition_events.find_by(event_id: "333").rounds.destroy_all
            expect(competition.competition_events.find_by(event_id: "333").rounds.length).to eq 0
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[222 333]).to_json, headers: headers
            expect(response).to be_successful
            expect(competition.competition_events.find_by(event_id: "333").rounds.length).to eq 1
          end

          it "does not allow adding events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333 333oh 222]).to_json, headers: headers
            expect(response).to have_http_status(:unprocessable_content)
            response_json = response.parsed_body
            expect(response_json["error"]).to eq "Cannot add events"
          end

          it "does not allow removing events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
            expect(response).to have_http_status(:unprocessable_content)
            response_json = response.parsed_body
            expect(response_json["error"]).to eq "Cannot remove events"
          end
        end

        context "unconfirmed competition" do
          it "allows adding events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333 333oh 222]).to_json, headers: headers
            expect(response).to have_http_status(:ok)
            expect(competition.reload.events.map(&:id)).to match_array %w[222 333 333oh]
          end

          it "allows removing events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
            expect(response).to have_http_status(:ok)
            expect(competition.reload.events.map(&:id)).to match_array %w[333]
          end
        end

        context "competition with results posted" do
          let(:competition) { create(:competition, :with_delegate, :with_organizer, :visible, :confirmed, :results_posted, event_ids: %w[222 333]) }

          it "does not allow updating events" do
            patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[222 333]).to_json, headers: headers
            expect(response).to have_http_status(:unprocessable_content)
            response_json = response.parsed_body
            expect(response_json["error"]).to eq "Cannot update events"
          end
        end
      end
    end

    describe "persons" do
      let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible, :registration_open, :with_valid_schedule) }
      let!(:registration) { create(:registration, :accepted, competition: competition) }
      let!(:organizer_registration) { create(:registration, :accepted, competition: competition, user: competition.organizers.first) }

      context "when signed in as a competition manager" do
        before { sign_in competition.organizers.first }

        it "can change roles for a person" do
          persons = [{ wcaUserId: registration.user.id, roles: %w[scrambler dataentry] }]
          patch api_v0_competition_update_wcif_path(competition), params: { formatVersion: Competition::WCIF_STABLE_VERSION, persons: persons }.to_json, headers: headers
          expect(registration.reload.roles).to eq %w[scrambler dataentry]
        end

        it "cannot override organizer role" do
          persons = [{ wcaUserId: organizer_registration.user.id, roles: ["scrambler"] }]
          patch api_v0_competition_update_wcif_path(competition), params: { formatVersion: Competition::WCIF_STABLE_VERSION, persons: persons }.to_json, headers: headers
          expect(organizer_registration.reload.roles).to eq ["scrambler"]
          person_wcif = competition.reload.to_wcif["persons"].find { |person| person["wcaUserId"] == organizer_registration.user.id }
          expect(person_wcif["roles"]).to match_array %w[scrambler organizer]
        end

        it "can change assignments for a person" do
          registration.assignments.create!(
            schedule_activity: ScheduleActivity.first, assignment_code: "staff-runner",
          )
          assignments = [
            { "activityId" => 1, "assignmentCode" => "competitor", "stationNumber" => nil },
            { "activityId" => 2, "assignmentCode" => "staff-judge", "stationNumber" => 3 },
          ]
          persons = [{ wcaUserId: registration.user.id, assignments: assignments }]
          patch api_v0_competition_update_wcif_path(competition), params: { formatVersion: Competition::WCIF_STABLE_VERSION, persons: persons }.to_json, headers: headers
          expect(registration.reload.assignments.map(&:to_wcif)).to match_array assignments
        end

        it "cannot change person immutable data" do
          persons = [{
            wcaUserId: registration.user.id,
            name: "New Name",
            wcaId: "2018NEWW01",
            registrantId: 123,
            countryIso2: "NEW",
            gender: "f",
            email: "new@email.com",
            avatar: nil,
            personalBests: [],
          }]
          expect do
            patch api_v0_competition_update_wcif_path(competition), params: { formatVersion: Competition::WCIF_STABLE_VERSION, persons: persons }.to_json, headers: headers
          end.not_to(change { competition.reload.to_wcif["persons"] })
        end
      end
    end

    describe "schedule" do
      let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible, :registration_open, :with_valid_schedule, schedule_only_one_venue: true, event_ids: ["333"], rounds_per_event: 2, groups_per_round: 2) }
      let!(:wcif) { competition.to_wcif.slice("formatVersion", "schedule") }

      context "when signed in as a competition manager" do
        before { sign_in competition.organizers.first }

        it "can set venues, rooms and activities" do
          expect do
            # Destroy everything
            competition.competition_venues.destroy_all
            # Reconstruct everything from the saved WCIF
            patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          end.not_to(change { competition.reload.to_wcif["schedule"] })
        end

        it "can update venues and rooms" do
          venue = competition.competition_venues.find_by(wcif_id: 2)
          room = venue.venue_rooms.find_by(wcif_id: 2)
          new_venue_attributes = {
            # keep the WCIF id to update the venue
            id: 2,
            name: "new name",
            countryIso2: "FR",
            latitudeMicrodegrees: 0,
            longitudeMicrodegrees: 0,
            timezone: "Europe/Paris",
            rooms: [{
              id: 2,
              name: "my new third room",
              activities: [],
              extensions: [{
                id: "com.third.party.room",
                specUrl: "https://example.com/room.json",
                data: {
                  capacity: 100,
                },
              }],
            }],
          }
          wcif["schedule"]["venues"][1] = new_venue_attributes
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          expect(response).to be_successful
          # We expect these objects to change!
          expect(venue.reload.name).to eq "new name"
          expect(room.reload.name).to eq "my new third room"
          expect(room.wcif_extensions.first.extension_id).to eq "com.third.party.room"
          # but we still want the first one to be untouched
          first_venue = competition.reload.competition_venues.find_by(wcif_id: 1)
          expect(first_venue.name).to eq "Venue 1"
        end

        it "can delete venues and rooms" do
          venue = competition.competition_venues.find_by(wcif_id: 2)
          wcif["schedule"]["venues"][1]["rooms"] = []
          wcif["schedule"]["venues"].delete_at(0)

          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          # We expect this object to change!
          expect(venue.reload.venue_rooms.size).to eq 0
          expect(competition.reload.competition_venues.size).to eq 1
          # We expect the rooms belonging to the deleted venue to be deleted too, so no more room should be there
          expect(VenueRoom.all.size).to eq 0
        end

        it "can update activities and nested activities" do
          room = competition.competition_venues.first.venue_rooms.first
          activity_with_child = room.schedule_activities.find_by(wcif_id: 1)
          wcif_room = wcif["schedule"]["venues"][0]["rooms"][0]
          wcif_room["activities"][0]["name"] = "new name"
          wcif_room["activities"][0]["childActivities"][0]["name"] = "foo"
          wcif_room["activities"][0]["childActivities"][1]["name"] = "bar"

          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers

          expect(activity_with_child.reload.name).to eq "new name"
          expect(activity_with_child.child_activities.find_by(wcif_id: 2).name).to eq "foo"
          expect(activity_with_child.child_activities.find_by(wcif_id: 3).name).to eq "bar"
        end

        it "can delete activities and nested activities" do
          room = competition.competition_venues.first.venue_rooms.first
          activity_with_child = room.schedule_activities.find_by(wcif_id: 1)
          # Remove the nested activity with a child activity
          wcif_room = wcif["schedule"]["venues"][0]["rooms"][0]
          wcif_room["activities"][0]["childActivities"].delete_at(1)
          # Remove an activity
          wcif_room["activities"].delete_at(1)

          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers

          expect(room.reload.schedule_activities.size).to eq 2
          expect(activity_with_child.reload.child_activities.size).to eq 1
          # We deleted one activity (lunch) and one child activity. Still leaves:
          #   - the original round + 2 groups as children
          #   - the second round + 1 child that was not deleted
          expect(ScheduleActivity.all.size).to eq 5
        end

        it "doesn't change anything when submitting an invalid WCIF" do
          wcif["schedule"]["venues"] = []
          wcif["schedule"]["startDate"] = nil
          expect do
            patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          end.not_to(change { competition.reload.competition_venues.size })
        end

        it "backs up the WCIF without an OAuth application" do
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          expect(CreateWcifRevisionJob).to have_been_enqueued.with(competition, competition.organizers.first, nil, restored_from_revision_number: nil)
        end

        it "doesn't back up an invalid WCIF" do
          wcif["schedule"]["venues"] = []
          wcif["schedule"]["startDate"] = nil
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          expect(CreateWcifRevisionJob).not_to have_been_enqueued
        end
      end
    end

    describe "extensions" do
      let!(:competition) { create(:competition, :with_organizer, :visible) }

      context "when signed in as a competition manager" do
        before { sign_in competition.organizers.first }

        it "can update WCIF root extensions" do
          extensions = [{
            "id" => "com.third.party.competition",
            "specUrl" => "https://example.com/competition.json",
            "data" => {
              "logoUrl" => "https://example.com/logo.jpg",
            },
          }]
          patch api_v0_competition_update_wcif_path(competition), params: { formatVersion: Competition::WCIF_STABLE_VERSION, extensions: extensions }.to_json, headers: headers
          expect(competition.wcif_extensions.first.to_wcif).to eq extensions.first
        end
      end
    end

    describe "OAuth user" do
      let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible) }

      context "as a competition manager" do
        let(:scopes) { Doorkeeper::OAuth::Scopes.new }
        let(:oauth_application) { create(:oauth_application) }

        before :each do
          scopes.add "manage_competitions"
          api_sign_in_as(competition.organizers.first, scopes: scopes, application: oauth_application)
        end

        it "backs up the WCIF with the OAuth application" do
          patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
          expect(CreateWcifRevisionJob).to have_been_enqueued.with(competition, competition.organizers.first, oauth_application, restored_from_revision_number: nil)
        end

        it "can update wcif" do
          competitor = create(:registration, :accepted, competition: competition)
          wcif = create_wcif_with_events(%w[333])
          round333_first = wcif[:events][0][:rounds][0]
          round333_first[:scrambleSetCount] = 2
          round333_first[:results] = [
            {
              personId: competitor.registrant_id,
              ranking: 10,
              attempts: [{ value: 456 }, { value: 745 }, { value: 657 }, { value: 465 }, { value: 835 }],
              best: 456,
              average: 622,
            },
          ]
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: { "CONTENT_TYPE" => "application/json" }
          expect(response).to be_successful
          rounds = competition.reload.competition_events.find_by(event_id: "333").rounds
          expect(rounds.length).to eq 1
          expect(rounds.first.scramble_set_count).to eq 2
          expect(rounds.first.live_results.length).to eq 1
          expect(rounds.first.live_results.first.live_attempts.pluck(:value)).to eq [456, 745, 657, 465, 835]
          expect(rounds.first.live_results.first.live_attempts.count).to eq 5
        end
      end

      context "as a normal user" do
        let!(:user) { create(:user) }
        let(:scopes) { Doorkeeper::OAuth::Scopes.new }

        before :each do
          scopes.add "manage_competitions"
          api_sign_in_as(user, scopes: scopes)
        end

        it "can't update wcif" do
          wcif = create_wcif_with_events(%w[333])
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: { "CONTENT_TYPE" => "application/json" }
          expect(response).to have_http_status :forbidden
          response_json = response.parsed_body
          expect(response_json["error"]).to eq "Not authorized to manage competition"
          expect(competition.reload.competition_events.find_by(event_id: "333").rounds.length).to eq 0
        end
      end
    end

    describe "CSRF" do
      let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible) }

      # CSRF protection is always disabled for tests, enable it for this these requests.
      around(:each) do |example|
        ActionController::Base.allow_forgery_protection = true
        example.run
        ActionController::Base.allow_forgery_protection = false
      end

      context "cookies based user" do
        before { sign_in create :user }

        it "prevents from CSRF attacks" do
          headers["ACCESS_TOKEN"] = "INVALID"
          wcif = create_wcif_with_events(%w[333])
          expect do
            patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          end.to raise_exception ActionController::InvalidAuthenticityToken
        end
      end

      context "OAuth user" do
        let(:scopes) { Doorkeeper::OAuth::Scopes.new }

        before :each do
          scopes.add "manage_competitions"
          api_sign_in_as(competition.organizers.first, scopes: scopes)
        end

        it "does not use CSRF protection as we use oauth token" do
          headers["ACCESS_TOKEN"] = nil
          wcif = create_wcif_with_events(%w[333])
          patch api_v0_competition_update_wcif_path(competition), params: wcif.to_json, headers: headers
          expect(response).to be_successful
        end
      end
    end
  end

  describe "WCIF revisions" do
    let!(:competition) { create(:competition, :with_delegate, :with_organizer, :with_competitor_limit, :visible) }
    let(:organizer) { competition.organizers.first }

    def back_up_wcif(editing_user = organizer, oauth_application = nil)
      CreateWcifRevisionJob.perform_now(competition, editing_user, oauth_application)
    end

    def round_result(registration, value)
      { personId: registration.registrant_id, ranking: 1, attempts: Array.new(5) { { value: value } }, best: value, average: value }
    end

    def wcif_with_333_results(*results)
      wcif = create_wcif_with_events(%w[333])
      wcif_event = wcif[:events].sole
      wcif.merge(events: [wcif_event.merge(rounds: [wcif_event[:rounds].sole.merge(results: results)])])
    end

    context "when signed in as a user who cannot manage the competition" do
      before do
        back_up_wcif
        sign_in create(:user)
      end

      it "cannot use any revision endpoint" do
        get api_v0_competition_wcif_revisions_path(competition)
        expect(response).to have_http_status(:forbidden)
        get api_v0_competition_wcif_revision_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
        put api_v0_competition_wcif_revision_anchor_path(competition, 1), params: { name: "Mine" }.to_json, headers: headers
        expect(response).to have_http_status(:forbidden)
        delete api_v0_competition_wcif_revision_anchor_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
        post api_v0_competition_wcif_revision_restore_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
      end
    end

    context "when signed in through a third-party OAuth app with the manage_competitions scope" do
      before do
        back_up_wcif
        api_sign_in_as(organizer, scopes: Doorkeeper::OAuth::Scopes.from_array(%w[manage_competitions]), application: create(:oauth_application, superapp: false))
      end

      it "cannot use any revision endpoint" do
        get api_v0_competition_wcif_revisions_path(competition)
        expect(response).to have_http_status(:forbidden)
        get api_v0_competition_wcif_revision_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
        put api_v0_competition_wcif_revision_anchor_path(competition, 1), params: { name: "Mine" }.to_json, headers: headers
        expect(response).to have_http_status(:forbidden)
        delete api_v0_competition_wcif_revision_anchor_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
        post api_v0_competition_wcif_revision_restore_path(competition, 1)
        expect(response).to have_http_status(:forbidden)
      end
    end

    context "when signed in through a superapp with the manage_competitions scope" do
      before do
        back_up_wcif
        api_sign_in_as(organizer, scopes: Doorkeeper::OAuth::Scopes.from_array(%w[manage_competitions]), application: create(:oauth_application, superapp: true))
      end

      it "can list revisions" do
        get api_v0_competition_wcif_revisions_path(competition)
        expect(response).to have_http_status(:ok)
      end
    end

    context "when signed in as a competition manager" do
      before { sign_in organizer }

      it "lists revisions without private data" do
        oauth_application = create(:oauth_application)
        delegate = competition.delegates.first
        back_up_wcif(delegate, oauth_application)
        competition.wcif_revisions.sole.anchor!("Before Groupifier import", delegate)

        get api_v0_competition_wcif_revisions_path(competition)

        expect(response).to have_http_status(:ok)
        revision_json = response.parsed_body.sole
        expect(revision_json).to include("revision_number" => 1, "anchor_name" => "Before Groupifier import", "restored_from_revision_number" => nil)
        expect(revision_json["edited_by"].keys).to match_array %w[id name class]
        expect(revision_json["anchor_history_entries"].sole["performed_by"].keys).to match_array %w[id name class]
        expect(revision_json["oauth_application"]).to eq("id" => oauth_application.id, "name" => oauth_application.name)
      end

      it "shows a revision's WCIF" do
        back_up_wcif

        get api_v0_competition_wcif_revision_path(competition, 1)

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to eq JSON.parse(competition.wcif_revisions.sole.wcif_json)
      end

      it "returns 404 for an unknown revision" do
        get api_v0_competition_wcif_revision_path(competition, 1)
        expect(response).to have_http_status(:not_found)
      end

      it "anchors and renames a revision" do
        back_up_wcif

        put api_v0_competition_wcif_revision_anchor_path(competition, 1), params: { name: "Before Groupifier import" }.to_json, headers: headers
        put api_v0_competition_wcif_revision_anchor_path(competition, 1), params: { name: "Final schedule" }.to_json, headers: headers

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["anchor_name"]).to eq "Final schedule"
        expect(response.parsed_body["anchor_history_entries"].pluck("action", "anchor_name")).to eq [
          ["anchor", "Before Groupifier import"],
          ["rename", "Final schedule"],
        ]
      end

      it "rejects an anchor name that is too long" do
        back_up_wcif

        put api_v0_competition_wcif_revision_anchor_path(competition, 1), params: { name: "a" * 256 }.to_json, headers: headers

        expect(response).to have_http_status(:unprocessable_content)
        expect(competition.wcif_revisions.sole.anchor_name).to be_nil
      end

      it "refuses to anchor beyond the limit" do
        stub_const("WcifRevision::MAX_ANCHORS", 1)
        back_up_wcif
        competition.wcif_revisions.sole.anchor!("Before Groupifier import", organizer)
        competition.update!(competitor_limit: 150)
        back_up_wcif(create(:user))

        put api_v0_competition_wcif_revision_anchor_path(competition, 2), params: { name: "Final schedule" }.to_json, headers: headers

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "Only 1 revisions can be anchored at a time. Please remove the anchor from another revision to anchor this one."
      end

      it "removes an anchor without deleting the revision" do
        stub_const("WcifRevision::MAX_REVISIONS", 1)
        back_up_wcif
        competition.wcif_revisions.sole.anchor!("Before Groupifier import", organizer)
        competition.update!(competitor_limit: 150)
        back_up_wcif(create(:user))

        delete api_v0_competition_wcif_revision_anchor_path(competition, 1)

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["anchor_name"]).to be_nil
        expect(competition.wcif_revisions.pluck(:revision_number)).to eq [1, 2]
      end

      it "restores a revision and backs up the result as a new revision" do
        patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[222 333]).to_json, headers: headers
        back_up_wcif
        patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers

        post api_v0_competition_wcif_revision_restore_path(competition, 1)

        expect(response).to have_http_status(:ok)
        expect(competition.reload.event_ids).to match_array %w[222 333]
        expect(CreateWcifRevisionJob).to have_been_enqueued.with(competition, organizer, nil, restored_from_revision_number: 1)
      end

      context "when the competition has no entry fee" do
        let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible, base_entry_fee_lowest_denomination: nil) }

        it "restores a revision" do
          back_up_wcif

          post api_v0_competition_wcif_revision_restore_path(competition, 1)

          expect(response).to have_http_status(:ok)
        end
      end

      it "keeps the live results entered since the revision" do
        first_competitor = create(:registration, :accepted, competition: competition)
        second_competitor = create(:registration, :accepted, competition: competition)
        first_result = round_result(first_competitor, 500)
        patch api_v0_competition_update_wcif_path(competition), params: wcif_with_333_results(first_result).to_json, headers: headers
        back_up_wcif
        patch api_v0_competition_update_wcif_path(competition), params: wcif_with_333_results(first_result, round_result(second_competitor, 600)).to_json, headers: headers

        post api_v0_competition_wcif_revision_restore_path(competition, 1)

        expect(response).to have_http_status(:ok)
        round = competition.reload.competition_events.find_by(event_id: "333").rounds.sole
        expect(round.live_results.pluck(:registration_id)).to contain_exactly(first_competitor.id, second_competitor.id)
      end

      it "refuses a revision without a round that has results now" do
        competitor = create(:registration, :accepted, competition: competition)
        back_up_wcif
        patch api_v0_competition_update_wcif_path(competition), params: wcif_with_333_results(round_result(competitor, 500)).to_json, headers: headers

        post api_v0_competition_wcif_revision_restore_path(competition, 1)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "This revision cannot be restored because it removes rounds that already have results: 3x3x3 Cube Final."
        expect(competition.reload.event_ids).to eq %w[333]
      end

      it "returns the error and changes nothing when the revision cannot be restored" do
        patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[222 333]).to_json, headers: headers
        back_up_wcif
        patch api_v0_competition_update_wcif_path(competition), params: create_wcif_with_events(%w[333]).to_json, headers: headers
        competition.update_columns(confirmed_at: Time.now)

        post api_v0_competition_wcif_revision_restore_path(competition, 1)

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["error"]).to eq "Cannot add events"
        expect(competition.reload.event_ids).to eq %w[333]
      end

      context "when the competition is confirmed and part of a series" do
        let(:series) { create(:competition_series) }
        let!(:competition) { create(:competition, :with_delegate, :with_organizer, :visible, :confirmed, competition_series: series) }
        let!(:hidden_sibling) { create(:competition, :not_visible, :confirmed, series_base: competition, competition_series: series, delegates: competition.delegates) }

        it "restores without touching the series" do
          back_up_wcif

          post api_v0_competition_wcif_revision_restore_path(competition, 1)

          expect(response).to have_http_status(:ok)
          expect(series.reload.competitions).to contain_exactly(competition, hidden_sibling)
        end
      end

      context "when results are submitted" do
        before do
          back_up_wcif
          competition.update!(results_submitted_at: Time.now)
        end

        it "lets only admins restore" do
          post api_v0_competition_wcif_revision_restore_path(competition, 1)
          expect(response).to have_http_status(:forbidden)

          sign_in create(:admin)
          post api_v0_competition_wcif_revision_restore_path(competition, 1)
          expect(response).to have_http_status(:ok)
        end
      end
    end
  end

  describe "GET #competition_index" do
    it 'returns a paginated list of competitions' do
      create_list(:competition, 5, :visible)
      get api_v0_competition_index_path
      expect(response).to be_successful

      response_json = response.parsed_body
      expect(response_json.length).to eq(5)
    end

    it 'takes parameter to filter by continent' do
      create_list(:competition, 6, :visible)
      create_list(:competition, 4, :visible, country_id: 'Afghanistan')

      get api_v0_competition_index_path, params: { continent: '_North America' }
      expect(response).to be_successful

      response_json = response.parsed_body
      expect(response_json.length).to eq(6)
    end

    context 'when a competition has venues in multiple countries' do
      let(:venue_location) { { latitude_microdegrees: 123_456, longitude_microdegrees: 123_456, timezone_id: 'Europe/Paris' } }
      let!(:multi_country_comp) do
        create(
          :competition,
          :visible,
          country_id: 'XW',
          city_name: 'Multiple Cities',
          event_ids: %w[333fm],
          competition_venues: [
            CompetitionVenue.new(name: 'Venue in France', wcif_id: 1, country_iso2: 'FR', **venue_location),
            CompetitionVenue.new(name: 'First venue in Brazil', wcif_id: 2, country_iso2: 'BR', **venue_location),
            CompetitionVenue.new(name: 'Second venue in Brazil', wcif_id: 3, country_iso2: 'BR', **venue_location),
          ],
        )
      end
      let!(:usa_comp) { create(:competition, :visible, country_id: 'USA', event_ids: %w[333fm]) }

      it 'is listed exactly once when filtering by the country of several venues' do
        get api_v0_competition_index_path, params: { country_iso2: 'BR', event_ids: %w[333fm] }
        expect(response.parsed_body.pluck('id')).to eq [multi_country_comp.id]
      end

      it 'is listed when filtering by the continent of a venue' do
        get api_v0_competition_index_path, params: { continent: '_South America' }
        expect(response.parsed_body.pluck('id')).to eq [multi_country_comp.id]
      end

      it 'is listed when filtering by its own fictive country' do
        get api_v0_competition_index_path, params: { country_iso2: 'XW' }
        expect(response.parsed_body.pluck('id')).to eq [multi_country_comp.id]
      end

      it 'is not listed when filtering by a country without a venue' do
        get api_v0_competition_index_path, params: { country_iso2: 'US' }
        expect(response.parsed_body.pluck('id')).to eq [usa_comp.id]
      end
    end

    it 'takes parameter to filter by scoretaking software' do
      create_list(:competition, 3, :visible, scoretaking_software: :internal)
      create_list(:competition, 2, :visible, scoretaking_software: :wca_live)

      get api_v0_competition_index_path, params: { scoretaking_software: 'internal' }
      expect(response).to be_successful

      response_json = response.parsed_body
      expect(response_json.length).to eq(3)
    end

    it 'rejects an unknown scoretaking software' do
      get api_v0_competition_index_path, params: { scoretaking_software: 'pen_and_paper' }
      expect(response).to have_http_status(:unprocessable_content)
    end
  end
end

def create_wcif_with_events(event_ids)
  {
    formatVersion: '2.1.1',
    events: event_ids.map do |event_id|
      {
        id: event_id,
        rounds: [
          {
            id: "#{event_id}-r1",
            format: "a",
            timeLimit: nil,
            cutoff: nil,
            participationRuleset: {
              participationSource: { type: "registrations" },
              reservedPlaces: nil,
            },
            scrambleSetCount: 1,
          },
        ],
      }
    end,
  }
end
