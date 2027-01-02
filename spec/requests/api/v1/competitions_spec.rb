# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API v1 Competitions" do
  let(:competition) { create(:competition, :visible, :results_posted, events: Event.where(id: '333')) }

  describe "GET #results" do
    let!(:round) { create(:round, competition: competition, event_id: "333", number: 1, total_number_of_rounds: 1) }
    let!(:result) { create(:result, competition: competition, event_id: "333", round: round, pos: 1, global_pos: 1) }

    it "is reachable without logging in" do
      get api_v1_competition_results_path(competition)

      expect(response).to be_successful
    end

    it "nests the results inside their round" do
      get api_v1_competition_results_path(competition)

      json = response.parsed_body
      expect(json.length).to eq 1
      expect(json.first).to include(
        "wcif_id" => "333-r1",
        "event_id" => "333",
        "round_type_id" => "f",
        "format_id" => "a",
        "ranking_mode" => "round",
      )
      expect(json.first["results"].pluck("id")).to eq [result.id]
    end

    it "does not repeat the round's context on each result" do
      get api_v1_competition_results_path(competition)

      expect(response.parsed_body.first["results"].first.keys)
        .not_to include("event_id", "round_type_id", "format_id", "competition_id")
    end

    it "omits the linked round ids for a round that is not part of a Dual Round" do
      get api_v1_competition_results_path(competition)

      expect(response.parsed_body.first).not_to have_key("linked_round_wcif_ids")
    end
  end

  describe "Dual Rounds" do
    let!(:first_round) { create(:round, competition: competition, event_id: "333", number: 1, total_number_of_rounds: 2) }
    let!(:final_round) { create(:round, competition: competition, event_id: "333", number: 2, total_number_of_rounds: 2) }

    let(:alice) { create(:person, name: "Alice Cuber") }
    let(:bob) { create(:person, name: "Bob Cuber") }
    let(:carol) { create(:person, name: "Carol Cuber") }

    before do
      create(:linked_round, rounds: [first_round, final_round])

      # Each competitor counts with their better average, which is 10.00 for alice, 15.00 for carol
      # and 20.00 for bob, so the podium is alice, carol, bob. Neither round ranks them that way on
      # its own, which is what `global_pos` exists to express.
      create(:result, person: alice, competition: competition, event_id: "333", round: first_round, round_type_id: "1", best: 500, average: 1000, pos: 1, global_pos: 1)
      create(:result, person: bob, competition: competition, event_id: "333", round: first_round, round_type_id: "1", best: 1500, average: 3000, pos: 2, global_pos: 3)
      create(:result, person: carol, competition: competition, event_id: "333", round: first_round, round_type_id: "1", best: 2500, average: 5000, pos: 3, global_pos: 2)
      create(:result, person: carol, competition: competition, event_id: "333", round: final_round, round_type_id: "f", best: 750, average: 1500, pos: 1, global_pos: 2)
      create(:result, person: bob, competition: competition, event_id: "333", round: final_round, round_type_id: "f", best: 1000, average: 2000, pos: 2, global_pos: 3)
      create(:result, person: alice, competition: competition, event_id: "333", round: final_round, round_type_id: "f", best: 2000, average: 4000, pos: 3, global_pos: 1)
    end

    it "marks both rounds as a Dual Round and names the whole link" do
      get api_v1_competition_results_path(competition)

      json = response.parsed_body
      expect(json.pluck("wcif_id")).to eq %w[333-r1 333-r2]
      expect(json.pluck("ranking_mode")).to eq %w[linked_round linked_round]
      expect(json.pluck("linked_round_wcif_ids")).to eq [%w[333-r1 333-r2], %w[333-r1 333-r2]]
    end

    it "carries the round position and the position across both rounds on every result" do
      get api_v1_competition_results_path(competition)

      first_round_results = response.parsed_body.first["results"]
      expect(first_round_results.map { [it["name"], it["pos"], it["global_pos"]] }).to eq [
        [alice.name, 1, 1],
        [bob.name, 2, 3],
        [carol.name, 3, 2],
      ]
    end

    it "ranks the podium across both rounds, keeping each competitor's better result" do
      get api_v1_competition_podiums_path(competition)

      json = response.parsed_body
      expect(json.length).to eq 1
      expect(json.first).to include("event_id" => "333", "format_id" => "a", "ranking_mode" => "linked_round")
      expect(json.first["results"].map { [it["name"], it["global_pos"], it["average"]] }).to eq [
        [alice.name, 1, 1000],
        [carol.name, 2, 1500],
        [bob.name, 3, 2000],
      ]
    end
  end

  describe "GET #live" do
    it 'groups recent and future live results competitions by status' do
      upcoming = create(:competition, :visible, scoretaking_software: :external, starts: 1.week.from_now)
      in_progress = create(:competition, :visible, scoretaking_software: :wca_live, starts: 1.day.ago, ends: 1.day.from_now)
      ended_two_weeks_ago = create(:competition, :visible, scoretaking_software: :internal, starts: 2.weeks.ago)
      ended_last_week = create(:competition, :visible, scoretaking_software: :internal, starts: 1.week.ago)
      create(:competition, :visible, scoretaking_software: :internal, starts: 2.months.ago)
      create(:competition, :cancelled, starts: 1.week.from_now)
      create(:competition, :not_visible, starts: 1.week.from_now)

      get api_v1_live_competitions_path
      expect(response).to be_successful

      response_json = response.parsed_body
      expect(response_json["upcoming"].pluck("id")).to eq([upcoming.id])
      expect(response_json["in_progress"].pluck("id")).to eq([in_progress.id])
      expect(response_json["past"].pluck("id")).to eq([ended_last_week.id, ended_two_weeks_ago.id])
    end
  end

  describe "GET #live_records" do
    it "renders recent live records with the round they were set in" do
      competition = create(:competition, :visible, event_ids: %w[333], starts: 1.day.ago)
      round = create(:round, competition: competition, event_id: "333", format_id: "a", number: 1, total_number_of_rounds: 1)
      registration = create(:registration, :accepted, competition: competition, user: create(:user, country_iso2: "US"), event_ids: %w[333])
      # Without standing records, any live result sets a world record
      create(:live_result, registration: registration, round: round, best: 900, average: 1000)

      get api_v1_live_records_path
      expect(response).to be_successful

      expect(response.parsed_body).to contain_exactly(
        a_hash_including("record_type" => "single", "record_tag" => "WR", "value" => 900, "event_id" => "333",
                         "competition_id" => competition.id, "competition_name" => competition.name,
                         "competition_scoretaking_software" => competition.scoretaking_software, "round_wcif_id" => "333-r1", "country_iso2" => "US"),
        a_hash_including("record_type" => "average", "record_tag" => "WR", "value" => 1000),
      )
    end
  end

  describe "GET #head_to_head" do
    let!(:competition) { create(:competition, :visible, with_rounds: true, h2h_finals_event_ids: ['333']) }
    let!(:round) { competition.competition_events.find_by(event_id: "333").rounds.first }
    let!(:users) { create_list(:user_with_wca_id, 2) }
    let!(:registrations) { users.map { create(:registration, competition: competition, user: it) } }
    let!(:match) { round.h2h_matches.create!(match_number: 1) }
    let!(:competitors) { users.map { match.h2h_match_competitors.create!(user: it) } }

    def enter_live_results(values)
      set = match.h2h_sets.create!(set_number: 1)

      registrations.zip(competitors, values).each_with_index do |(registration, competitor, value), index|
        live_result = create(:live_result, registration: registration, round: round, best: value, average: 0,
                                           global_pos: index + 1, local_pos: index + 1, attempts_count: 0)
        live_attempt = create(:live_attempt, live_result: live_result, value: value, attempt_number: 1)
        set.h2h_attempts.create!(h2h_match_competitor: competitor, live_attempt: live_attempt, set_attempt_number: 1)
      end
    end

    it "renders matches with competitors, sets and attempts" do
      enter_live_results([500, 600])

      get api_v1_competition_head_to_head_path(competition)
      expect(response).to be_successful

      json = response.parsed_body
      expect(json.length).to eq 1
      expect(json[0]["wcif_id"]).to eq round.wcif_id
      expect(json[0]["event_id"]).to eq "333"

      json_match = json[0]["matches"][0]
      expect(json_match["match_number"]).to eq 1
      expect(json_match["competitors"].pluck("user_id")).to match_array users.map(&:id)
      expect(json_match["competitors"].pluck("wca_id")).to match_array users.map(&:wca_id)
      expect(json_match["sets"][0]["attempts"].pluck("value")).to contain_exactly(500, 600)
    end

    it "takes final positions from the live standings before results are posted" do
      enter_live_results([500, 600])

      get api_v1_competition_head_to_head_path(competition)

      competitors_json = response.parsed_body.dig(0, "matches", 0, "competitors")
      expect(competitors_json.to_h { [it["user_id"], it["final_pos"]] })
        .to eq({ users[0].id => 1, users[1].id => 2 })
    end

    it "prefers posted results over the live standings once results exist" do
      enter_live_results([500, 600])
      # Deliberately the reverse of the live standings, so we can tell which won.
      users.reverse.each_with_index do |user, index|
        create(:result, competition: competition, round: round, person: user.person,
                        event_id: "333", round_type_id: round.round_type_id, format_id: "h",
                        best: 500, average: 0, pos: index + 1)
      end

      get api_v1_competition_head_to_head_path(competition)

      competitors_json = response.parsed_body.dig(0, "matches", 0, "competitors")
      expect(competitors_json.to_h { [it["user_id"], it["final_pos"]] })
        .to eq({ users[0].id => 2, users[1].id => 1 })
    end

    it "orders matches and sets by number regardless of insertion order" do
      round.h2h_matches.create!(match_number: 3)
      round.h2h_matches.create!(match_number: 2)
      [3, 1, 2].each { match.h2h_sets.create!(set_number: it) }

      get api_v1_competition_head_to_head_path(competition)

      json_round = response.parsed_body[0]
      expect(json_round["matches"].pluck("match_number")).to eq [1, 2, 3]
      expect(json_round["matches"][0]["sets"].pluck("set_number")).to eq [1, 2, 3]
    end

    it "renders nothing for a competition without head-to-head rounds" do
      plain_competition = create(:competition, :visible, with_rounds: true)

      get api_v1_competition_head_to_head_path(plain_competition)

      expect(response).to be_successful
      expect(response.parsed_body).to be_empty
    end
  end

  describe "GET #show" do
    it "is reachable without logging in" do
      get api_v1_competition_path(competition)

      expect(response).to be_successful
      expect(response.parsed_body).to include("id" => competition.id, "short_name" => competition.short_name, "events" => include("event_ids" => ["333"]))
      expect(response.parsed_body["location"]).to include("latitude_degrees" => competition.latitude_degrees, "longitude_degrees" => competition.longitude_degrees)
    end

    it "lists only the announced competitions of its series" do
      series = create(:competition_series)
      announced_competition = create(:competition, :visible, competition_series: series, latitude: 43_641_740, longitude: -79_376_902, start_date: '2023-01-01', end_date: '2023-01-01')
      create(:competition, :not_visible, competition_series: series, latitude: 43_641_740, longitude: -79_376_902, start_date: '2023-01-02', end_date: '2023-01-02')

      get api_v1_competition_path(announced_competition)

      expect(response.parsed_body["competition_series_ids"]).to eq [announced_competition.id]
    end

    it "lists the competitions of its series by start date" do
      series = create(:competition_series)
      later_competition = create(:competition, :visible, competition_series: series, latitude: 43_641_740, longitude: -79_376_902, start_date: '2023-01-02', end_date: '2023-01-02')
      earlier_competition = create(:competition, :visible, competition_series: series, latitude: 43_641_740, longitude: -79_376_902, start_date: '2023-01-01', end_date: '2023-01-01')

      get api_v1_competition_path(later_competition)

      expect(response.parsed_body["competition_series_ids"]).to eq [earlier_competition.id, later_competition.id]
    end

    it "returns no contact when the organizers left it blank" do
      blank_contact_competition = create(:competition, :visible, contact: "")

      get api_v1_competition_path(blank_contact_competition)

      expect(response.parsed_body["contact"]).to be_nil
    end

    it "lists the championships it holds" do
      championship = create(:competition, :visible, championship_types: %w[world PL])

      get api_v1_competition_path(championship)

      expect(response.parsed_body["championship_types"]).to match_array %w[world PL]
    end

    describe "competitor limit" do
      it "is returned when the limit is enabled" do
        limited_competition = create(:competition, :visible, :with_competitor_limit)

        get api_v1_competition_path(limited_competition)

        expect(response.parsed_body.dig("registration_info", "competitor_limit")).to eq 100
      end

      it "is null when the limit is disabled, even if a number is stored" do
        unlimited_competition = create(:competition, :visible, competitor_limit_enabled: false, competitor_limit: 100)

        get api_v1_competition_path(unlimited_competition)

        expect(response.parsed_body.dig("registration_info", "competitor_limit")).to be_nil
      end
    end

    it "returns its guest entry status" do
      restricted_competition = create(:competition, :visible, guest_entry_status: :restricted)

      get api_v1_competition_path(restricted_competition)

      expect(response.parsed_body.dig("registration_info", "guest_entry_status")).to eq "restricted"
    end

    it "serializes its organization team without their deprecated team data" do
      get api_v1_competition_path(competition)

      expect(response.parsed_body["organization_team"].first.keys).to contain_exactly("id", "name", "url", "avatar", "roles")
    end

    it "has no URL for team members without a WCA ID" do
      organizer = create(:user)
      organizer_competition = create(:competition, :visible, organizers: [organizer])

      get api_v1_competition_path(organizer_competition)

      organizer_json = response.parsed_body["organization_team"].find { it["id"] == organizer.id }
      expect(organizer_json["url"]).to be_nil
    end

    it "lists the roles of each team member" do
      get api_v1_competition_path(competition)

      roles_by_id = response.parsed_body["organization_team"].to_h { [it["id"], it["roles"]] }
      expect(roles_by_id).to eq({
                                  competition.lead_delegate_id => %w[delegate lead_delegate],
                                  competition.organizers.first.id => %w[organizer],
                                })
    end

    it "marks the lead organizer" do
      ServerSetting.create!(name: ServerSetting::LEAD_ORGANIZER_REGIONS, value: { "USA" => { type: "Country", effective_date: "2000-01-01" } }.to_json)
      lead_organizer = create(:user)
      lead_organizer_competition = create(:competition, :visible, organizers: [lead_organizer], lead_organizer: lead_organizer)

      get api_v1_competition_path(lead_organizer_competition)

      roles_by_id = response.parsed_body["organization_team"].to_h { [it["id"], it["roles"]] }
      expect(roles_by_id[lead_organizer.id]).to eq %w[organizer lead_organizer]
    end

    it "lists a delegate who also organizes only once" do
      delegate = create(:delegate)
      self_organized_competition = create(:competition, :visible, delegates: [delegate], organizers: [delegate])

      get api_v1_competition_path(self_organized_competition)

      expect(response.parsed_body["organization_team"].pluck("id", "roles")).to eq [[delegate.id, %w[organizer delegate lead_delegate]]]
    end

    it "marks trainee and junior delegates" do
      trainee_delegate = create(:trainee_delegate)
      junior_delegate = create(:junior_delegate)
      upcoming_competition = create(:competition, :visible, :future, delegates: [create(:delegate), trainee_delegate, junior_delegate])

      get api_v1_competition_path(upcoming_competition)

      roles_by_id = response.parsed_body["organization_team"].to_h { [it["id"], it["roles"]] }
      expect(roles_by_id[trainee_delegate.id]).to eq %w[trainee_delegate]
      expect(roles_by_id[junior_delegate.id]).to eq %w[junior_delegate]
    end

    it "reports a delegate's status at the time of the competition" do
      promoted_delegate = create(:user_with_wca_id)
      create(:trainee_delegate_role, user: promoted_delegate, start_date: 1.year.ago, end_date: 1.month.ago)
      create(:delegate_role, user: promoted_delegate, start_date: 1.month.ago)
      past_competition = create(:competition, :visible, starts: 3.months.ago, delegates: [create(:delegate), promoted_delegate])

      get api_v1_competition_path(past_competition)

      promoted_json = response.parsed_body["organization_team"].find { it["id"] == promoted_delegate.id }
      expect(promoted_json["roles"]).to eq %w[trainee_delegate]
    end

    it "counts delegates without any recorded role as full delegates" do
      retired_delegate = create(:user_with_wca_id)
      past_competition = create(:competition, :visible, :past, delegates: [create(:delegate), retired_delegate])

      get api_v1_competition_path(past_competition)

      retired_json = response.parsed_body["organization_team"].find { it["id"] == retired_delegate.id }
      expect(retired_json["roles"]).to eq %w[delegate]
    end

    it "gives organizers no delegate role" do
      organizer = create(:user_with_wca_id)
      organizer_competition = create(:competition, :visible, organizers: [organizer])

      get api_v1_competition_path(organizer_competition)

      organizer_json = response.parsed_body["organization_team"].find { it["id"] == organizer.id }
      expect(organizer_json["roles"]).to eq %w[organizer]
    end

    it "lists its schedule venues" do
      scheduled_competition = create(:competition, :visible, with_schedule: true)

      get api_v1_competition_path(scheduled_competition)

      expect(response.parsed_body["venues"].pluck("wcif_id")).to match_array scheduled_competition.competition_venues.pluck(:wcif_id)
    end

    context "when the competition is unannounced" do
      let(:unannounced_competition) { create(:competition, :not_visible, :with_organizer) }

      it "is not found for anonymous users, exactly like a missing competition" do
        get api_v1_competition_path("NotAComp2026")
        missing_body = response.parsed_body

        get api_v1_competition_path(unannounced_competition)

        expect(response).to have_http_status(:not_found)
        expect(response.parsed_body.to_json).to eq missing_body.to_json.gsub("NotAComp2026", unannounced_competition.id)
      end

      it "hides its results, podiums and head-to-head rounds from anonymous users" do
        get api_v1_competition_results_path(unannounced_competition)
        expect(response).to have_http_status(:not_found)

        get api_v1_competition_podiums_path(unannounced_competition)
        expect(response).to have_http_status(:not_found)

        get api_v1_competition_head_to_head_path(unannounced_competition)
        expect(response).to have_http_status(:not_found)
      end

      it "does not let shared caches store its results for its organizers" do
        api_sign_in_as(unannounced_competition.organizers.first, scopes: Doorkeeper::OAuth::Scopes.from_string("manage_competitions"))

        get api_v1_competition_results_path(unannounced_competition)

        expect(response).to be_successful
        expect(response.headers["Cache-Control"]).to include("private")
      end

      it "is not found for users who can't manage it" do
        api_sign_in_as(create(:user))

        get api_v1_competition_path(unannounced_competition)

        expect(response).to have_http_status(:not_found)
      end

      it "is not found for its organizers when their token lacks the manage_competitions scope" do
        api_sign_in_as(unannounced_competition.organizers.first)

        get api_v1_competition_path(unannounced_competition)

        expect(response).to have_http_status(:not_found)
      end

      it "is returned to its organizers when their token has the manage_competitions scope" do
        api_sign_in_as(unannounced_competition.organizers.first, scopes: Doorkeeper::OAuth::Scopes.from_string("manage_competitions"))

        get api_v1_competition_path(unannounced_competition)

        expect(response).to be_successful
        expect(response.parsed_body["id"]).to eq unannounced_competition.id
      end
    end

    context "when the competition was announced and then hidden" do
      let(:hidden_competition) { create(:competition, :confirmed, :announced, :not_visible) }

      it "is not found for anonymous users" do
        get api_v1_competition_path(hidden_competition)

        expect(response).to have_http_status(:not_found)
      end

      it "is returned as hidden to its organizers" do
        api_sign_in_as(hidden_competition.organizers.first, scopes: Doorkeeper::OAuth::Scopes.from_string("manage_competitions"))

        get api_v1_competition_path(hidden_competition)

        expect(response).to be_successful
        expect(response.parsed_body["status"]).to eq "hidden"
      end
    end
  end

  describe "GET #warnings" do
    let(:manage_scopes) { Doorkeeper::OAuth::Scopes.from_string("manage_competitions") }

    it "warns anonymous users that a visible competition is not announced yet" do
      visible_competition = create(:competition, :visible)

      get api_v1_competition_warnings_path(visible_competition)

      expect(response).to be_successful
      expect(response.parsed_body).to eq [{ "id" => "announcement", "key" => "competitions.messages.not_announced" }]
    end

    it "is not found for anonymous users when the competition is unannounced" do
      get api_v1_competition_warnings_path(create(:competition, :not_visible))

      expect(response).to have_http_status(:not_found)
    end

    it "lists the setup warnings of an unannounced competition to its organizers" do
      unannounced_competition = create(:competition, :not_visible, :with_organizer, events: [])
      api_sign_in_as(unannounced_competition.organizers.first, scopes: manage_scopes)

      get api_v1_competition_warnings_path(unannounced_competition)

      expect(response).to be_successful
      expect(response.headers["Cache-Control"]).to include("private")
      expect(response.parsed_body.pluck("id")).to include("invisible", "events")
    end

    it "reminds the Delegate to submit results and post the report once the competition is over" do
      past_competition = create(:competition, :visible, :announced, :past)
      api_sign_in_as(past_competition.delegates.first, scopes: manage_scopes)

      get api_v1_competition_warnings_path(past_competition)

      expect(response.parsed_body.pluck("id")).to start_with("submit_results", "delegate_report")
    end

    it "does not remind users who are not Delegates of the competition" do
      past_competition = create(:competition, :visible, :announced, :past)
      api_sign_in_as(create(:user), scopes: manage_scopes)

      get api_v1_competition_warnings_path(past_competition)

      expect(response.parsed_body.pluck("id")).not_to include("submit_results", "delegate_report")
    end

    it "does not remind the Delegate when their token lacks the manage_competitions scope" do
      past_competition = create(:competition, :visible, :announced, :past)
      api_sign_in_as(past_competition.delegates.first)

      get api_v1_competition_warnings_path(past_competition)

      expect(response.parsed_body.pluck("id")).not_to include("submit_results", "delegate_report")
    end

    it "nests translatable params, like the event name of a round" do
      unannounced_competition = create(:competition, :not_visible, :with_organizer)
      round = create(:round, competition: unannounced_competition, event_id: "333", time_limit: TimeLimit.new(centiseconds: 5.minutes.in_centiseconds), cutoff: Cutoff.new(number_of_attempts: 2, attempt_result: 6.minutes.in_centiseconds))
      api_sign_in_as(unannounced_competition.organizers.first, scopes: manage_scopes)

      get api_v1_competition_warnings_path(unannounced_competition)

      expect(response.parsed_body).to include(
        "id" => "cutoff_is_greater_than_time_limit#{round.id}",
        "key" => "competitions.messages.cutoff_is_greater_than_time_limit",
        "params" => { "round_number" => 1, "event" => { "key" => "events.333" } },
      )
    end
  end

  describe "unknown competition" do
    it "returns not found for the results" do
      get api_v1_competition_results_path("NotAComp2026")

      expect(response).to have_http_status(:not_found)
    end

    it "returns not found for the podiums" do
      get api_v1_competition_podiums_path("NotAComp2026")

      expect(response).to have_http_status(:not_found)
    end
  end
end
