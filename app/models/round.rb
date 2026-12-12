# frozen_string_literal: true

class Round < ApplicationRecord
  belongs_to :competition_event
  belongs_to :linked_round, optional: true, validate: true, touch: true

  # see https://www.worldcubeassociation.org/regulations/#9v2
  #   Checked on the round rather than on its LinkedRound, because a link is saved together with its first round,
  #   before the final round has joined it.
  #   `linked_round?` in the `if:` only saves a DB query for rounds outside a Dual Round
  #   (`final_round_of_championship?` looks up the championships). The validation means the same without it.
  validates :linked_round, absence: { message: "cannot include the final round of any championship" }, if: %i[linked_round? final_round_of_championship?]

  has_one :competition, through: :competition_event
  delegate :competition_id, to: :competition_event

  has_many :h2h_matches, -> { order(:match_number) }, inverse_of: :round
  alias_method :matches, :h2h_matches

  has_one :event, through: :competition_event
  # CompetitionEvent uses the cached value
  delegate :event_id, :event, to: :competition_event

  has_many :registrations, through: :competition_event

  has_many :matched_scramble_sets, dependent: :delete_all

  # For the following association, we want to keep it to be able to do some joins,
  # but we definitely want to use cached values when directly using the method.
  belongs_to :format
  def format
    Format.c_find(format_id)
  end

  delegate :can_change_time_limit?, to: :event

  scope :ordered, -> { order(:number) }
  scope :h2h, -> { where(is_h2h_mock: true) }
  # A round is final when it's the last round (mirrors #final_round?), or when it's
  # co-linked with the final round (a linked round marks both rounds as final).
  scope :final, lambda {
    finals = where("number = total_number_of_rounds")
    finals.or(where(linked_round_id: finals.where.not(linked_round_id: nil).select(:linked_round_id)))
  }

  serialize :time_limit, coder: TimeLimit
  validates_associated :time_limit

  serialize :cutoff, coder: Cutoff
  validates_associated :cutoff

  serialize :participation_condition, coder: ResultConditions::ResultCondition
  validates_associated :participation_condition

  belongs_to :participation_source, polymorphic: true
  has_many :target_rounds, class_name: "Round", as: :participation_source

  has_many :schedule_activities, -> { root_activities }, dependent: :destroy, inverse_of: :round

  has_many :wcif_extensions, as: :extendable, dependent: :delete_all

  has_many :live_results, -> { order(:global_pos) }, inverse_of: :round
  has_many :live_competitors, through: :live_results, source: :registration
  has_many :colinked_rounds, ->(rd) { where.not(id: rd.id) }, through: :linked_round, source: :rounds
  has_many :colinked_results, through: :colinked_rounds, source: :live_results
  has_many :results
  has_many :scrambles

  MAX_NUMBER = 4
  validates :number,
            numericality: { only_integer: true,
                            greater_than_or_equal_to: 1,
                            less_than_or_equal_to: MAX_NUMBER,
                            unless: :old_type? }

  # Qualification rounds/b-final are handled weirdly, they have round number 0
  # and do not count towards the total amount of rounds.
  OLD_TYPES = %w[0 b].freeze
  validates :old_type, inclusion: { in: OLD_TYPES, allow_nil: true }
  after_validation(if: :old_type?) do
    self.number = 0
  end

  # The event dictates which formats are even allowed in the first place, hence the prefix
  delegate :formats, :format_ids, to: :event, prefix: :allowed
  delegate :wcif_ids, to: :linked_round, prefix: true, allow_nil: true
  validates :format, inclusion: { in: :allowed_formats, message: ->(round, _args) { "'#{round.format_id}' is not allowed for '#{round.event_id}'" } }

  validates :participation_condition, presence: { if: :participation_condition_changed?, unless: :initial_round?, message: "cannot be un-set on a non-initial round" }, on: :update
  validates :participation_condition, absence: { if: :initial_round?, message: "cannot be set on an initial round" }

  validates :participation_source_type, comparison: { equal_to: LinkedRound.model_name, if: :participation_source_linked?, message: "must be the linked round group when the previous rounds are linked" }

  after_destroy :destroy_orphaned_linked_round
  private def destroy_orphaned_linked_round
    self.linked_round&.destroy_if_orphaned
  end

  after_save :reset_linked_round_information, if: :linked_round_previously_changed?
  private def reset_linked_round_information
    self.linked_round&.reset_round_information
  end

  def initialize(attributes = nil)
    # Overrides the default constructor to setup the default time limit if not
    # set explicitly.
    # We do want to let the opportunity to the user to specify the 'undefined'
    # time limit represented as null in the db (TimeLimit::UNDEF_TL)
    attributes ||= {}
    # Note there is a subtle difference between using '||=' and 'key?'.
    # We do want to allow specifying a 'nil' value for the :time_limit attribute.
    attributes[:time_limit] = TimeLimit.new unless attributes.key?(:time_limit)
    super
  end

  # Compute a round type id from round information
  def round_type_id
    if number == total_number_of_rounds
      cutoff ? "c" : "f"
    elsif number == 1
      cutoff ? "d" : "1"
    elsif number == 2
      cutoff ? "e" : "2"
    elsif old_type == "0"
      cutoff ? "h" : "0"
    elsif old_type == "b"
      "b"
    else
      # Cutoff third round/Semi Final
      cutoff ? "g" : "3"
    end
  end

  def formats_used
    cutoff_format = Format.c_find!(cutoff.number_of_attempts.to_s) if cutoff
    [cutoff_format, format].compact
  end

  def full_format_name(with_short_names: false, with_tooltips: false)
    # 'with_tooltips' implies that short names are used for display, and long
    # names are used in the tooltip.
    phase_formats = formats_used
    phase_formats.map! do |f|
      if with_tooltips
        content_tag(:span, f.short_name, data: { toggle: "tooltip" }, title: f.name)
      elsif with_short_names
        f.short_name
      else
        f.name
      end
    end
    safe_join(phase_formats, " / ")
  end

  def round_type
    RoundType.c_find(round_type_id)
  end

  def initial_round?
    # NOTE: This is not quite the same as `first_round`. That method only checks for number,
    #   here we actually check for source type. The difference is when your first round(s)
    #   are linked to each other:
    #   - `first_round?` only returns `true` for the _very_ first round
    #   - `initial_round?` returns `true` for every round in the same link as the first.
    self.participation_source_type == CompetitionEvent.model_name
  end

  def final_round?
    number == total_number_of_rounds
  end

  def final_round_of_championship?
    final_round? && competition.any_championship?
  end

  def linked_round?
    self.linked_round.present?
  end

  def participation_source_linked?
    self.participation_source&.try(:linked_round?)
  end

  def name
    Round.name_from_attributes(event, round_type)
  end

  def time_limit_to_s
    time_limit.to_s(self)
  end

  def cutoff_to_s(short: false)
    cutoff ? cutoff.to_s(self, short: short) : ""
  end

  def participation_condition_to_desc(short: false)
    # The `presence` and `absence` validations on `participation_condition` make sure that
    #   the source is always another round or linked round.
    # If the source is the original competition event (initial round), then the condition will be nil,
    #   and the code never reaches the actual `to_desc` implementation.
    self.participation_condition&.to_desc(self.participation_source, short: short)
  end

  def advancement_condition_to_desc(short: false)
    target_participation_condition&.to_desc(self, short: short)
  end

  def live_podium
    linked_round&.live_podium || live_results.advancing.where(global_pos: LiveResult::PODIUM_RANGE)
  end

  def advancing_competitor_ids
    live_results.advancing.pluck(:registration_id)
  end

  private def bulk_insert_history(live_ids_to_insert, entered_by_user, **attributes)
    history_entries = live_ids_to_insert.map { LiveResultHistoryEntry.build(live_result_id: it, entered_by_id: entered_by_user.id, **attributes) }

    history_entry_attributes = history_entries.map { it.attributes.symbolize_keys.except(:id, :created_at, :updated_at) }
    LiveResultHistoryEntry.insert_all(history_entry_attributes)
  end

  def open_and_lock_previous(locking_user)
    open_count = open_round!(locking_user)
    return [open_count, 0] if first_round?

    [open_count, participation_source.lock_results(locking_user)]
  end

  def clear_round!(clearing_user)
    LiveAttempt.where(live_result_id: live_result_ids).delete_all
    # We have to use update_all here because live_attempts_count is write protected
    live_results.update_all(best: 0, average: 0, live_attempts_count: 0, advancing: false, advancing_questionable: false, single_record_tag: nil, average_record_tag: nil).tap do
      # live_results were changed via raw SQL, refresh the loaded association so lifecycle_state is accurate
      live_results.reset
      self.bulk_insert_history(live_result_ids, clearing_user, action_type: :cleared)
    end
  end

  def close_round!(closing_user)
    live_results.destroy_all.count.tap do
      participation_source.unlock_results(closing_user) unless first_round?
    end
  end

  def open_round!(opening_user)
    advancing_reg_ids = participation_source.advancing_competitor_ids

    empty_results = advancing_reg_ids.map do |reg_id|
      LiveResult.empty_result_attributes(reg_id, self.id)
    end
    LiveResult.insert_all!(empty_results)
    # live_results were inserted via raw SQL, refresh the loaded association so lifecycle_state is accurate
    live_results.reset

    inserted_ids = self.live_results.where(registration_id: advancing_reg_ids).ids
    self.bulk_insert_history(inserted_ids, opening_user, action_type: :opened)
    inserted_ids.count
  end

  def create_empty_live_result(registration_id)
    live_results.find_or_create_by(registration_id: registration_id) do |lr|
      lr.assign_attributes(LiveResult.empty_result_attributes(registration_id, id))
    end
  end

  def total_competitors
    live_results.size
  end

  def recompute_live_columns(skip_advancing: false)
    with_lock do
      recompute_local_pos
      recompute_global_pos
      recompute_advancing unless skip_advancing
    end

    # We need to reset because live results are changed directly on SQL level for more optimized queries
    live_results.reset
    linked_round&.live_results&.reset
  end

  def target_participation_condition
    self.linked_round&.target_participation_condition || self.target_rounds.first&.participation_condition
  end

  def ranking_format
    self.format
  end

  def ranking_event
    self.event
  end

  def recompute_advancing
    if linked_round.present?
      colinked_done = colinked_rounds.all?(&:score_taking_done?)
      return linked_round.recompute_advancing(colinked_done)
    end

    Live::Advancing.recompute_advancing(self)
  end

  def recompute_global_pos
    return if format_id == "h"

    # For non-linked rounds, global_pos was already set equal to local_pos in recompute_local_pos
    return if linked_round.blank?

    query = Live::Advancing.recompute_global_pos_query(format, linked_round, "registration_id", "live_results")

    ActiveRecord::Base.connection.exec_query query
  end

  def recompute_results_global_pos
    return if format_id == "h"
    return if linked_round.blank?

    query = Live::Advancing.recompute_global_pos_query(format, linked_round, "person_id", "results")

    ActiveRecord::Base.connection.exec_query query
  end

  def recompute_inbox_results_global_pos
    return if format_id == "h"
    return if linked_round.blank?

    query = Live::Advancing.recompute_global_pos_query(format, linked_round, "person_id", "inbox_results")

    ActiveRecord::Base.connection.exec_query query
  end

  def recompute_local_pos
    return if format_id == "h"

    rank_by = ActiveRecord::Base.connection.quote_column_name(format.rank_by_column)
    # We only want to decide ties by single in events decided by average
    secondary_rank_by = ActiveRecord::Base.connection.quote_column_name(format.secondary_rank_by_column) if format.secondary_rank_by_column
    # The following query uses an `ORDER BY best <= 0, best ASC` trick. The idea is:
    #   1. The first part of the `ORDER BY` evaluates to a boolean. Booleans are just
    #     `TINYINT` in MySQL with TRUE=1 and FALSE=0, so that FALSE < TRUE.
    #     This means that valid attempts where `best <= 0` is FALSE come first, and
    #     invalid attempts where `best <= 0` is TRUE come last.
    #   2. The attempts are then sorted among themselves using their normal numeric value.
    #     This works in particular because sorting in MySQL is stable, i.e. the sorting
    #     based on the second part won't destroy the order established by the first part.
    #
    # For non-linked rounds global_pos equals local_pos, so we set both here to avoid
    # a second UPDATE in recompute_global_pos.

    # For average-ranked formats, within the invalid-average group we further separate results
    # by whether their best single is also invalid (all DNF/DNS), pushing those to the very bottom.
    # Then sort by best single so e.g. incomplete (average=0, best=39) ranks above DNF mean
    # (average=-1, best=40), and both rank above all-DNF (average=-1, best=-1).
    order_clause = if secondary_rank_by
                     primary_sort = "IF(#{rank_by} > 0, #{rank_by}, #{secondary_rank_by})"
                     "#{rank_by} <= 0, #{secondary_rank_by} <= 0, #{primary_sort} ASC, #{secondary_rank_by} ASC"
                   else
                     "#{rank_by} <= 0, #{rank_by} ASC"
                   end

    ActiveRecord::Base.connection.exec_query <<~SQL.squish
      UPDATE live_results r
      LEFT JOIN (
          SELECT id,
                 RANK() OVER (
                     ORDER BY #{order_clause}
                 ) AS `rank`
          FROM live_results
          WHERE round_id = #{id} AND best != 0
      ) ranked
      ON r.id = ranked.id
      SET r.local_pos = ranked.rank#{', r.global_pos = ranked.rank' if linked_round.blank?}
      WHERE r.round_id = #{id};
    SQL
  end

  # The results are deliberately re-`includes`d even when the caller has already loaded
  # them: DiffHelper diffs this before and after a mutation, so the second call has to go
  # back to the database to see it. Read-only callers that preloaded the attempts
  # themselves can skip the extra queries with `reload: false`.
  def to_live_state(reload: true)
    results = reload ? live_results.includes(:live_attempts) : live_results
    results.map(&:to_live_state)
  end

  def current_state_hash(reload: true)
    Live::DiffHelper.state_hash(to_live_state(reload: reload))
  end

  def completed_competitors
    if live_results.loaded?
      live_results.count(&:complete?)
    else
      fully_done = live_results.where(live_attempts_count: format.expected_solve_count)

      if cutoff.present?
        only_done_cutoff_attempts = live_results
                                    .where(live_attempts_count: cutoff.number_of_attempts)
        didnt_meet_cutoff = only_done_cutoff_attempts.where(best: cutoff.attempt_result..)
                                                     .or(only_done_cutoff_attempts.where(best: ...0))
        return fully_done.or(didnt_meet_cutoff).count
      end

      fully_done.count
    end
  end

  def score_taking_done?
    any_live_results? && completed_competitors == total_competitors
  end

  def time_limit_undefined?
    can_change_time_limit? && time_limit == TimeLimit::UNDEF_TL
  end

  def participation_condition_is_valid?
    initial_round? || participation_condition?
  end

  def cutoff_is_greater_than_time_limit?
    cutoff && time_limit != TimeLimit::UNDEF_TL && time_limit.cumulative_round_ids.empty? ? cutoff.attempt_result > time_limit.centiseconds : false
  end

  # cutoffs are too fast if they are less than 5 seconds
  def cutoff_is_too_fast?
    cutoff && self.event.timed_event? && cutoff.attempt_result < 500
  end

  # cutoffs are too slow if they are more than 10 minutes
  def cutoff_is_too_slow?
    cutoff && self.event.timed_event? && cutoff.attempt_result > 60_000
  end

  # time limits are too fast if they are less than 10 seconds
  def time_limit_is_too_fast?
    time_limit != TimeLimit::UNDEF_TL && time_limit.centiseconds < 1000
  end

  # time limits are too slow if they are more than 10 minutes in fast events
  def time_limit_is_too_slow?
    time_limit != TimeLimit::UNDEF_TL && time_limit.cumulative_round_ids.empty? && self.event.fast_event? && time_limit.centiseconds > 60_000
  end

  def self.find_by_wcif_id!(wcif_id, competition_id, includes: [])
    event_id, number = Round.parse_wcif_id(wcif_id).values_at(:event_id, :round_number)

    all_includes = [:competition_event, *Array.wrap(includes)]

    Round.includes(all_includes).find_by!(competition_event: { competition_id: competition_id, event_id: event_id }, number: number)
  end

  def self.parse_wcif_id(wcif_id)
    ScheduleActivity.parse_activity_code(wcif_id)
  end

  def load_live_results!(round_results_wcif, current_user, version: Competition::WCIF_STABLE_VERSION)
    person_id_to_registration_id = self.competition.registrations
                                       .to_h { [it.registrant_id, it.id] }

    results_by_registration_id = self.live_results.index_by(&:registration_id)
    recorded_registration_ids = results_by_registration_id.keys

    database_now = self.current_time_from_proper_timezone

    self.transaction do
      incoming_registration_ids = round_results_wcif.map { person_id_to_registration_id[it["personId"]] }
      recorded_not_incoming = results_by_registration_id.except(*incoming_registration_ids)

      round_already_had_results = !results_by_registration_id.empty?

      result_ids_to_delete = recorded_not_incoming.values.pluck(:id)
      # Hard-deleting the current round matches our ILR quitting behavior.
      #   TODO: Think it over whether that's really the best idea.
      LiveResult.where(id: result_ids_to_delete).delete_all

      unless self.first_round?
        registrations_who_were_deleted = recorded_not_incoming.values.pluck(:registration_id)

        # Mark everyone from previous rounds as quit
        previous_round_results = self.participation_source
                                     .live_results
                                     .where(registration_id: registrations_who_were_deleted)

        previous_round_results.update_all(quit_by_id: current_user)

        quit_history_items = previous_round_results.ids.map do |result_id|
          {
            live_result_id: result_id,
            entered_by_id: current_user.id,
            entered_at: database_now,
            action_type: :quit,
            action_source: :api_sync,
          }
        end

        LiveResultHistoryEntry.insert_all!(quit_history_items)
      end

      result_data_to_load = round_results_wcif.map do |round_result_wcif|
        registration_db_id = person_id_to_registration_id[round_result_wcif["personId"]]

        # The REAL `last_attempt_entered_at` is being set below at the very end,
        #   because only at that point can we compute which results _actually_ changed.
        # But MySQL upserting needs a "default value" to assume for the INSERT INTO part,
        #   so we just copy over the one which we already have
        last_attempt_entered_at = results_by_registration_id[registration_db_id]&.last_attempt_entered_at || database_now

        # Normally, this column is computed by a Rails `counter_cache`, but because we're using a bulk operation,
        #   we have to manually assign the value instead.
        attempts_count = round_result_wcif["attempts"]&.length || 0

        {
          registration_id: registration_db_id,
          round_id: self.id,
          best: round_result_wcif["best"],
          average: round_result_wcif["average"],
          global_pos: round_result_wcif["ranking"],
          local_pos: round_result_wcif["ranking"],
          last_attempt_entered_at: last_attempt_entered_at,
          live_attempts_count: attempts_count,
        }
      end

      LiveResult.upsert_all(result_data_to_load)

      # Reload to get the generated IDs
      results_by_registration_id = self.live_results.reload
                                       .includes(:live_attempts)
                                       .index_by(&:registration_id)

      result_wcif_by_id = round_results_wcif.index_by do |round_result_wcif|
        registration_id = person_id_to_registration_id[round_result_wcif["personId"]]
        results_by_registration_id[registration_id].id
      end

      result_field = LiveAttempt.wcif_result_field(version)
      attempts_to_load = result_wcif_by_id.flat_map do |live_result_id, round_result_wcif|
        round_result_wcif["attempts"].map.with_index(1) do |attempt, attempt_number|
          {
            live_result_id: live_result_id,
            attempt_number: attempt_number,
            value: attempt[result_field],
          }
        end
      end

      LiveAttempt.upsert_all(attempts_to_load) if attempts_to_load.any?

      # Every synced result needs its stale attempts pruned down to the incoming count.
      #   This MUST be driven by all incoming results, not just `attempts_to_load`, so that
      #   results whose attempts were cleared (count 0) also get pruned. Otherwise their
      #   previously-synced attempts get orphaned and `live_results` diverges from `round_results`.
      attempt_count_by_result_id = result_wcif_by_id.transform_values do |round_result_wcif|
        round_result_wcif["attempts"]&.length || 0
      end

      # Group by count so we clean up "once per number of attempts", which in reality is
      #   only a handful of queries because barely any results have an unusual attempt count.
      results_grouped_by_attempt_count = attempt_count_by_result_id.group_by { |_result_id, count| count }

      results_grouped_by_attempt_count.each do |valid_count, results|
        result_ids = results.map { |result_id, _count| result_id }

        LiveAttempt.where(live_result_id: result_ids)
                   .where.not(attempt_number: ..valid_count)
                   .delete_all
      end

      histories_to_generate = round_results_wcif.filter_map do |round_result_wcif|
        registration_id = person_id_to_registration_id[round_result_wcif["personId"]]
        live_result = results_by_registration_id[registration_id]
        result_already_existed = recorded_registration_ids.include?(registration_id)

        build_history_entry(round_result_wcif, live_result, current_user, database_now,
                            result_already_existed: result_already_existed,
                            round_already_had_results: round_already_had_results)
      end

      LiveResultHistoryEntry.insert_all!(histories_to_generate) if histories_to_generate.any?

      results_which_changed = histories_to_generate.pluck(:live_result_id)
      LiveResult.where(id: results_which_changed).update_all(last_attempt_entered_at: database_now)
    end

    # Sync up all internal results columns not covered by the sync payload
    #   This also resets the corresponding `live_results` associations
    self.recompute_live_columns
  end

  private def build_history_entry(round_result_wcif, live_result, current_user, database_now,
                                  result_already_existed:, round_already_had_results:)
    recorded_attempts = live_result.live_attempts.pluck(:value)
    imported_attempts = round_result_wcif["attempts"].pluck("result")

    result_has_attempts = !imported_attempts.empty?
    attempts_have_changed = recorded_attempts != imported_attempts

    return if result_has_attempts && !attempts_have_changed

    action_type = if result_has_attempts
                    :scoretaking
                  elsif result_already_existed
                    :cleared
                  elsif round_already_had_results
                    :advanced_next
                  else
                    :opened
                  end

    attempts = imported_attempts if action_type == :scoretaking

    {
      live_result_id: live_result.id,
      entered_by_id: current_user.id,
      entered_at: database_now,
      attempt_details: attempts,
      action_type: action_type,
      action_source: :api_sync,
    }
  end

  def self.find_previous_wcif_v1_round(wcif_round, all_wcif_rounds)
    # WCIF round numbers are 1-based, but we need 0-based array access
    round_index = self.parse_wcif_id(wcif_round["id"])[:round_number] - 1

    return nil if round_index.zero?

    # This call is safe because we checked `round_index` to be > 0 directly above.
    previous_wcif_round = all_wcif_rounds[round_index - 1]
    previous_advancement_condition = previous_wcif_round["advancementCondition"]

    # Linked rounds expressed as V1 can yield "fake" 100% advancement conditions
    was_fake_dual_condition = previous_advancement_condition.present?
                              && previous_advancement_condition["type"] == 'percent'
                              && previous_advancement_condition["level"] == 100

    # Skip over linked rounds (based on heuristic). They're meant to have all identical advancement conditions
    #   within the same link.
    return self.find_previous_wcif_v1_round(previous_wcif_round, all_wcif_rounds) if was_fake_dual_condition

    previous_wcif_round
  end

  def self.load_wcif_participation_condition(wcif_round, all_wcif_rounds, version: Competition::WCIF_STABLE_VERSION)
    if Gem::Version.new(version) >= Gem::Version.new("2.0.0")
      result_condition = wcif_round.dig("participationRuleset", "participationSource", "resultCondition")
      ResultConditions::ResultCondition.load(result_condition)
    else
      previous_wcif_round = self.find_previous_wcif_v1_round(wcif_round, all_wcif_rounds)

      # The first round(s) at the head of an event schedule are not supposed to have any resultCondition
      #   because their source type will turn out to be `CompetitionEvent` anyways.
      return nil if previous_wcif_round.blank?

      previous_advancement_condition = previous_wcif_round["advancementCondition"]
      previous_round_format = Format.c_find(previous_wcif_round["format"])

      ResultConditions::Utils.upcycle_advancement_condition(previous_advancement_condition, previous_round_format)
    end
  end

  def self.wcif_to_round_attributes(event, round_wcif, all_rounds_wcif, version: Competition::WCIF_STABLE_VERSION)
    {
      number: self.parse_wcif_id(round_wcif["id"])[:round_number],
      total_number_of_rounds: all_rounds_wcif.size,
      format_id: round_wcif["format"],
      time_limit: event.can_change_time_limit? ? TimeLimit.load(round_wcif["timeLimit"]) : nil,
      cutoff: Cutoff.load(round_wcif["cutoff"]),
      participation_condition: self.load_wcif_participation_condition(round_wcif, all_rounds_wcif, version: version),
      scramble_set_count: round_wcif["scrambleSetCount"],
    }
  end

  def self.backport_participation_source(round_model, all_rounds_model)
    return round_model.competition_event if round_model.number == 1

    if round_model.linked_round.present?
      first_round_in_link = round_model.linked_round.first_round_in_link

      if round_model != first_round_in_link
        return self.backport_participation_source(
          first_round_in_link,
          all_rounds_model,
        )
      end
    end

    # If we reached this point, we implicitly know that round_number > 1
    #   so looking back in the all_rounds array is fine.
    # Note that we calculate -1 for "previous round" AND -1 because round numbers are 1-based,
    #   which gives -2 in total.
    previous_round = all_rounds_model[round_model.number - 2]

    previous_round.linked_round || previous_round
  end

  def self.compute_linked_round(round_wcif, round_model, all_rounds_model)
    linked_round_ids = round_wcif["linkedRounds"]&.sort_by { self.parse_wcif_id(it)[:round_number] }

    return nil if linked_round_ids.blank?

    existing_linked_round = all_rounds_model.filter { linked_round_ids.include? it.wcif_id }
                                            .filter { it.number < round_model.number } # always start building links in-order
                                            .filter_map(&:linked_round)
                                            .first

    existing_linked_round || round_model.build_linked_round
  end

  def lock_results(locking_user)
    live_results.update_all(locked_by_id: locking_user.id).tap do
      bulk_insert_history(live_results.ids, locking_user, action_type: :locked)
    end
  end

  def unlock_results(unlocking_user)
    live_results.update_all(locked_by_id: nil).tap do
      bulk_insert_history(live_results.ids, unlocking_user, action_type: :unlocked)
    end
  end

  STATE_LOCKED = "locked"
  STATE_OPEN = "open"
  STATE_READY = "ready"
  STATE_PENDING = "pending"
  STATE_BLOCKED = "blocked"

  # Keyed by the clause of https://www.worldcubeassociation.org/regulations/#9m each message describes
  INSUFFICIENT_COMPETITORS_MESSAGES = {
    "9m1" => "a round with 99 or fewer competitors must have at most two subsequent rounds",
    "9m2" => "a round with 15 or fewer competitors must have at most one subsequent round",
    "9m3" => "a round with 7 or fewer competitors must not have subsequent rounds",
  }.freeze

  # Minimum number of competitors a previous round needs to satisfy each clause
  MIN_COMPETITORS_PER_CLAUSE = {
    "9m1" => 100,
    "9m2" => 16,
    "9m3" => 8,
  }.freeze

  def lifecycle_state
    return STATE_LOCKED if locked?
    return STATE_OPEN if any_live_results?
    return STATE_PENDING unless participation_source.score_taking_done?
    return STATE_BLOCKED if insufficient_competitors_violation.present?

    STATE_READY
  end

  # Returns the violated regulation clause ("9m1"/"9m2"/"9m3") if opening this round
  # would violate https://www.worldcubeassociation.org/regulations/#9m, which limits
  # how many rounds an event may hold based on the competitor counts of earlier rounds.
  def insufficient_competitors_violation
    # We allow opening all linked rounds even if that would break the rule for a better user experience
    return nil if linked_round.present?

    # Each earlier round caps the number of the last round the event may hold,
    #   based on how many competitors it had; the tightest (lowest) cap binds us.
    binding_cap = participation_source.previous_rounds.map do |previous|
      subsequent_rounds_allowed = MIN_COMPETITORS_PER_CLAUSE.values.count { previous.total_competitors >= it }

      {
        max_round_number: previous.number + subsequent_rounds_allowed,
        subsequent_rounds_allowed: subsequent_rounds_allowed,
      }
    end.min_by { it[:max_round_number] }

    return nil if binding_cap.nil?

    enforced_max_round = [binding_cap[:max_round_number], 4].min # 9m: events may have at most four rounds
    return nil if enforced_max_round >= number

    # The fewer subsequent rounds a previous round allows, the stricter the clause it violates
    MIN_COMPETITORS_PER_CLAUSE.keys.reverse[binding_cap[:subsequent_rounds_allowed]]
  end

  # How many competitors the round needs to be allowed under
  # https://www.worldcubeassociation.org/regulations/#9m. Only linked
  # rounds can be opened while violating 9m, every other round is STATE_BLOCKED instead.
  def min_competitors_to_open
    MIN_COMPETITORS_PER_CLAUSE.values.reverse[number - 2] if number > 1
  end

  def any_live_results?
    live_results.any?
  end

  def locked?
    return false unless any_live_results?

    if live_results.loaded?
      live_results.count(&:locked?) == total_competitors
    else
      live_results.locked.count == total_competitors
    end
  end

  def first_round?
    number == 1 || (linked_round.present? && linked_round.first_round_in_link.number == 1)
  end

  alias_method :advancement_results, :live_results

  # Port from https://github.com/thewca/wca-live/blob/main/lib/wca_live/scoretaking/advancing.ex#L143
  # Basically this just removes the number one placed competitor and then sees who of the non-advancing
  # competitors would make it if that competitor got dnf
  def next_participating_without(competitors_being_quit)
    live_results = self.participation_source.advancement_results.to_a

    already_quit_ids = live_results.select(&:quit?).pluck(:id)

    first_advancing = live_results.find(&:advancing?)

    candidate_ids = live_results.reject(&:advancing?).reject(&:quit?).pluck(:id)

    return [] if candidate_ids.empty?

    quit_result_ids = live_results.select { Array(competitors_being_quit).include?(it.registration_id) }.pluck(:id)
    ignored_ids = [first_advancing&.id].compact | quit_result_ids | already_quit_ids

    advancement_determining = live_results.reject { ignored_ids.include? it.id }

    # Assume that everyone who quit got dnf
    worst_results = ignored_ids.map do |ignored_id|
      LiveResult.build(
        id: ignored_id,
        round: self.participation_source.rounds.first,
        best: LiveResult::WORST_POSSIBLE_SCORE,
        average: LiveResult::WORST_POSSIBLE_SCORE,
      )
    end

    results_with_worst = (advancement_determining + worst_results).sort_by(&:values_for_sorting)

    hypothetically_advancing_ids = self.participation_condition.apply(results_with_worst).pluck(:id)
    next_advancing_ids = hypothetically_advancing_ids & candidate_ids

    live_results.select { next_advancing_ids.include? it.id }
  end

  def rounds
    [self]
  end

  # The round-like ancestors that feed into this one, walking back through
  #   `participation_source` until it bottoms out at the CompetitionEvent.
  def previous_rounds
    [self, *participation_source.previous_rounds]
  end

  def quit_from_round!(registration_id, quitting_user, to_advance: nil)
    with_lock do
      Live::DiffHelper.broadcast_changes(self) do
        result = live_results.find_by!(registration_id: registration_id)
        result.destroy!
        live_results.create(to_advance.map { { **LiveResult.empty_result_attributes(it.registration_id, self.id) } }) if to_advance.present?
        recompute_advancing
        live_results.reset
      end

      return 1 if first_round?

      participation_source.rounds.count do |round|
        1 + Live::DiffHelper.broadcast_changes(round) do
          round.live_results.where(id: to_advance&.pluck(:id)).update!(advancing: true)
          round.live_results.where(registration_id: registration_id).count { |r| r.mark_as_quit!(quitting_user) }
        end
      end
    end
  end

  def bulk_quit_from_round!(registration_ids, quitting_user, to_advance: nil)
    with_lock do
      Live::DiffHelper.broadcast_changes(self) do
        live_results.where(registration_id: registration_ids).find_each(&:destroy!)
        live_results.create(to_advance.map { { **LiveResult.empty_result_attributes(it.registration_id, self.id) } }) if to_advance.present?
        recompute_advancing
        live_results.reset
      end

      return registration_ids.length if first_round?

      participation_source.rounds.sum do |round|
        Live::DiffHelper.broadcast_changes(round) do
          round.live_results.where(id: to_advance&.pluck(:id)).update!(advancing: true)
          round.live_results.where(registration_id: registration_ids).find_each { |r| r.mark_as_quit!(quitting_user) }
        end
        registration_ids.length
      end
    end
  end

  def wcif_id
    "#{self.event_id}-r#{self.number}"
  end

  def human_id
    "#{self.event_id}-#{self.round_type_id}"
  end

  def to_string_map(short: false)
    {
      wcif_id: wcif_id,
      name: name,
      event_id: event_id,
      cumulative_round_ids: time_limit.cumulative_round_ids,
      format_name: full_format_name(with_short_names: true),
      time_limit: time_limit_to_s,
      cutoff: cutoff_to_s(short: short),
      advancement: advancement_condition_to_desc(short: short),
    }
  end

  def as_wcif_participation_source(target_round)
    {
      "type" => "round",
      "roundId" => self.wcif_id,
      "resultCondition" => target_round.participation_condition&.to_wcif,
    }
  end

  def to_wcif(include_results: true, version: Competition::WCIF_STABLE_VERSION)
    at_least_v2 = Gem::Version.new(version) >= Gem::Version.new("2.0.0")

    base_wcif = {
      "id" => wcif_id,
      "format" => self.format_id,
      "timeLimit" => event.can_change_time_limit? ? time_limit&.to_wcif : nil,
      "cutoff" => cutoff&.to_wcif(version: version),
      "scrambleSetCount" => self.scramble_set_count,
      "results" => include_results ? live_results.map { it.to_wcif(version: version) } : nil,
      "extensions" => wcif_extensions.map(&:to_wcif),
    }

    if at_least_v2
      base_wcif.merge(
        "linkedRounds" => linked_round&.wcif_ids,
        "participationRuleset" => {
          "participationSource" => participation_source.as_wcif_participation_source(self),
          "reservedPlaces" => nil,
        },
      )
    else
      base_wcif.merge(
        "advancementCondition" => target_participation_condition&.to_v1_wcif,
      )
    end
  end

  RANKING_MODES = {
    within_round: "round",
    linked_round: "linked_round",
    head_to_head: "head_to_head",
  }.freeze

  # What decides a competitor's final position in this round. `pos` always ranks them within the
  # round itself; in a Dual Round `global_pos` additionally spans every round of the link, and in
  # a Head-to-Head round both come from match outcomes rather than from comparing times.
  def ranking_mode
    return RANKING_MODES[:head_to_head] if is_h2h_mock?
    return RANKING_MODES[:linked_round] if linked_round_id?

    RANKING_MODES[:within_round]
  end

  V1_RESULTS_SERIALIZE_OPTIONS = {
    only: %w[format_id],
    methods: %w[wcif_id event_id round_type_id ranking_mode linked_round_wcif_ids],
  }.freeze

  def to_v1_results_json
    # The results are sorted here rather than by the association so that the ordering is not
    # something every caller of `round.results` pays for.
    sorted_results = results.sort_by { [it.pos, it.person_name] }

    self.as_json(V1_RESULTS_SERIALIZE_OPTIONS)
        .merge("results" => sorted_results.as_json(Result::V1_ROUND_SERIALIZE_OPTIONS))
        .compact
  end

  def to_live_results_json(only_podiums: false, state_hash: current_state_hash)
    # For podiums we need the combined competitor set of the whole linked round
    #   (live_podium spans every linked round). For regular round views we only
    #   want this round's own competitors; the frontend merges the linked rounds
    #   back together when it needs the combined set.
    competitors = only_podiums ? (linked_round&.live_competitors || live_competitors) : live_competitors
    {
      **self.to_wcif(include_results: false, version: Competition::WCIF_VERSION_CATALOGUE[:latest]).compact_blank,
      "round_id" => id,
      "competitors" => competitors.includes(:user).map(&:to_live_json),
      "results" => only_podiums ? live_podium : live_results,
      "state_hash" => state_hash,
      "linked_round_ids" => linked_round&.wcif_ids,
      "completed_competitors" => completed_competitors,
    }.compact
  end

  def to_live_info_json
    state = lifecycle_state
    json = {
      # WCIF v2 so that the frontend knows about linked rounds
      **self.to_wcif(include_results: false, version: Competition::WCIF_VERSION_CATALOGUE[:latest]).compact_blank,
      "state" => state,
      "min_competitors_to_open" => min_competitors_to_open,
    }
    if [STATE_OPEN, STATE_LOCKED].include?(state)
      json = json.merge({
                          "total_competitors" => total_competitors,
                        })
    end

    if state == STATE_OPEN
      json = json.merge({
                          "completed_competitors" => completed_competitors,
                        })
    end

    if state == STATE_BLOCKED
      json = json.merge({
                          "competitor_count_needed" => MIN_COMPETITORS_PER_CLAUSE[insufficient_competitors_violation],
                        })
    end
    json
  end

  H2H_SERIALIZE_OPTIONS = {
    only: [],
    methods: %w[wcif_id event_id round_type_id matches],
  }.freeze

  # H2H rounds store their final standings either as posted results or, before
  # posting, as live results. Results are keyed by WCA ID (hence the hop through
  # Person to reach the user) and live results by registration. Both walk
  # associations that the caller is expected to preload, so that serializing many
  # rounds costs a constant number of queries.
  def h2h_final_positions_by_user_id
    @h2h_final_positions_by_user_id ||= compute_h2h_final_positions_by_user_id
  end

  private def compute_h2h_final_positions_by_user_id
    return live_results.to_h { |live_result| [live_result.registration.user_id, live_result.global_pos] } if results.none?

    # Anonymizing a competitor moves their results to a fresh Person with no user account (see
    # `User#anonymize` and `Person#anonymize`), so there is no user ID to key their position by.
    results.filter_map { |result| [result.person.user.id, result.pos] if result.person.user.present? }.to_h
  end

  def self.wcif_json_schema(version: Competition::WCIF_STABLE_VERSION)
    {
      "type" => "object",
      "properties" => self.wcif_json_schema_properties(version: version),
    }
  end

  def self.wcif_json_schema_properties(version: Competition::WCIF_STABLE_VERSION)
    base_properties = {
      "id" => { "type" => "string" },
      "format" => { "type" => "string", "enum" => Format.ids },
      "timeLimit" => TimeLimit.wcif_json_schema,
      "cutoff" => Cutoff.wcif_json_schema(version: version),
      "results" => { "type" => "array", "items" => LiveResult.wcif_json_schema(version: version) },
      "scrambleSets" => { "type" => "array" }, # TODO: expand on this
      "scrambleSetCount" => { "type" => "integer" },
      "extensions" => { "type" => "array", "items" => WcifExtension.wcif_json_schema },
    }

    if Gem::Version.new(version) >= Gem::Version.new("2.0.0")
      base_properties.merge(
        "linkedRounds" => {
          "type" => %w[array null],
          "items" => { "type" => "string" },
        },
        "participationRuleset" => {
          "type" => "object",
          "properties" => {
            "participationSource" => {
              "oneOf" => [
                {
                  "type" => "object",
                  "properties" => {
                    "type" => { "const" => "registrations" },
                  },
                },
                {
                  "type" => "object",
                  "properties" => {
                    "type" => { "const" => "round" },
                    "roundId" => { "type" => "string" },
                    "resultCondition" => ResultConditions::ResultCondition.wcif_json_schema,
                  },
                },
                {
                  "type" => "object",
                  "properties" => {
                    "type" => { "const" => "linkedRounds" },
                    "roundIds" => {
                      "type" => "array",
                      "items" => { "type" => "string" },
                    },
                    "resultCondition" => ResultConditions::ResultCondition.wcif_json_schema,
                  },
                },
              ],
            },
            "reservedPlaces" => {
              "type" => %w[object null],
              "properties" => {
                "nationalities" => {
                  "type" => "array",
                  "items" => { "type" => "string" },
                },
                "reservations" => { "type" => "integer" },
              },
            },
          },
        },
      )
    else
      base_properties.merge(
        "advancementCondition" => {
          "type" => %w[object null],
          "properties" => {
            "type" => { "type" => "string", "enum" => %w[attemptResult percent ranking] },
            "level" => { "type" => "integer" },
          },
        },
      )
    end
  end

  def self.name_from_attributes_id(event_id, round_type_id)
    name_from_attributes(Event.c_find(event_id), RoundType.c_find(round_type_id))
  end

  def self.name_from_attributes(event, round_type)
    I18n.t("round.name", event_name: event.name, round_name: round_type.name)
  end
end
