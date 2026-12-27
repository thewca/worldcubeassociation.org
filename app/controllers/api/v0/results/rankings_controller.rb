# frozen_string_literal: true

class Api::V0::Results::RankingsController < Api::V0::Results::ResultsController
  before_action :require_four_pad_filterable_event!, if: :four_pad_requested?

  def index
    support_old_links!

    # Default params
    params[:region] ||= REGION_WORLD
    params[:years] = YEARS_ALL # FIXME: this is disabling years filters for now
    params[:show] ||= SHOW_100_PERSONS
    params[:gender] ||= GENDER_ALL

    params[:show] = params[:show]&.gsub(/\d+/, "100") # FIXME: this is disabling anything except show 100 for now

    shared_constants_and_conditions

    raise WcaExceptions::BadApiParameter.new("Unknown ranking type, must be one of: #{@types.join(', ')}", json_property: :type) if @types.exclude?(params[:type])

    record_timestamp = ComputeAuxiliaryData.successful_start_date || Date.current
    is_4_pad = four_pad_requested?
    cache_params = ResultsController.compute_cache_key(MODE_RANKINGS_NEXT, **params_for_cache, is_4_pad: ("4-pad" if is_4_pad))

    is_average = params[:type] == @types[1]
    value = is_average ? "average" : "best"
    concise_table_name = "concise_#{params[:type]}_results#{'_4_pad' if is_4_pad}"
    four_pad_condition = "AND results.competition_id IN (SELECT id FROM competitions WHERE is_4_pad)" if is_4_pad

    is_by_region = params[:show] == "by region"
    splitted_show_param = params[:show]&.split
    show = splitted_show_param[0].to_i
    is_persons = splitted_show_param[1] == "persons"
    is_results = splitted_show_param[1] == "results"
    raise WcaExceptions::BadApiParameter.new("Unknown show value, must be '100 persons', '100 results' or 'by region'", json_property: :show) if [is_persons, is_results, is_by_region].none?

    limit_condition = "LIMIT #{show}"

    query = if is_persons
              <<~SQL.squish
                SELECT
                  results.*,
                  results.#{value} value,
                  competitions.cell_name competition_name,
                  competitions.country_id competition_country_id
                FROM (
                  SELECT MIN(value_and_id) value_and_id
                  FROM #{concise_table_name} results
                  #{'JOIN persons ON results.person_id = persons.wca_id and persons.sub_id = 1' if @gender_condition.present?}
                  WHERE 1
                    #{@event_condition}
                    #{@region_condition}
                    #{@gender_condition}
                  GROUP BY person_id
                  ORDER BY value_and_id
                  #{limit_condition}
                ) top
                JOIN results ON results.id = value_and_id % 1000000000
                JOIN competitions on competitions.id = results.competition_id
                ORDER BY value, person_name
              SQL
            elsif is_results
              if is_average
                <<~SQL.squish
                  SELECT
                    results.*,
                    average value,
                    competitions.cell_name competition_name,
                    competitions.country_id competition_country_id
                  FROM (
                    #{select_result_ids_sql}
                    #{'JOIN persons ON results.person_id = persons.wca_id and persons.sub_id = 1' if @gender_condition.present?}
                    WHERE average > 0
                      #{@event_condition}
                      #{@region_condition}
                      #{@gender_condition}
                    ORDER BY average, person_name, competition_id, round_type_id
                    #{limit_condition}
                  ) AS average_results
                    INNER JOIN results ON results.id = average_results.id
                    JOIN competitions on competitions.id = results.competition_id
                  ORDER BY average, person_name, competition_id, round_type_id
                SQL
              else
                <<~SQL.squish
                  SELECT
                    results.*,
                    result_attempts.value,
                    competitions.cell_name competition_name,
                    competitions.country_id competition_country_id
                  FROM (
                    #{select_result_ids_sql}
                    #{'JOIN persons ON results.person_id = persons.wca_id and persons.sub_id = 1' if @gender_condition.present?}
                    WHERE best > 0
                      #{@event_condition}
                      #{@region_condition}
                      #{@gender_condition}
                    ORDER BY best, person_name, competition_id, round_type_id
                    #{limit_condition}
                  ) AS best_results
                    INNER JOIN results ON results.id = best_results.id
                    INNER JOIN result_attempts ON result_attempts.result_id = results.id
                    JOIN competitions on competitions.id = results.competition_id
                  WHERE value > 0
                  ORDER BY value, person_name, competition_id, round_type_id
                  #{limit_condition}
                SQL
              end
            elsif is_by_region
              <<~SQL.squish
                SELECT
                  results.*,
                  results.#{value} value,
                  competitions.cell_name competition_name,
                  competitions.country_id competition_country_id
                FROM (
                  SELECT results.id
                  FROM (
                    SELECT
                      results.country_id record_country_id,
                      MIN(#{value}) record_value
                    FROM #{concise_table_name} results
                    #{'JOIN persons ON results.person_id = persons.wca_id and persons.sub_id = 1' if @gender_condition.present?}
                    WHERE 1
                      #{@event_condition}
                      #{@gender_condition}
                    GROUP BY results.country_id
                  ) records
                  JOIN results ON results.#{value} = record_value AND results.country_id = record_country_id
                  #{'JOIN persons ON results.person_id = persons.wca_id and persons.sub_id = 1' if @gender_condition.present?}
                  WHERE 1
                    #{four_pad_condition}
                    #{@event_condition}
                    #{@gender_condition}
                ) record_results
                JOIN results ON results.id = record_results.id
                JOIN competitions on competitions.id = results.competition_id
                ORDER BY value, results.country_id, start_date, person_name
              SQL
            end

    # TODO: move this to rankings-page-api when migration to next is done so this can be properly precompute
    rankings = Rails.cache.fetch ["rankings-page-api-next", "augmented", *cache_params, record_timestamp] do
      rows = DbHelper.execute_cached_query(cache_params, record_timestamp, query)

      # As of writing this comment, we are maintaining two frontends.
      #   Augmenting the attempts manually (instead of clever joining)
      #   is the most reasonable compromise for backwards-compatibility.
      # Feel free to improve this once the React-Rails frontend is dead.
      Result.augment_attempts(rows.as_json)
    end

    render json: {
      rankings: rankings,
      timestamp: record_timestamp,
    }
  end

  private def four_pad_requested?
    ActiveRecord::Type::Boolean.new.cast(params[:is_4_pad])
  end

  private def select_result_ids_sql
    return "SELECT results.id FROM results" unless four_pad_requested?

    # Without STRAIGHT_JOIN, MySQL walks all results of the event (or all persons of a gender) looking for the few 4-pad ones.
    "SELECT STRAIGHT_JOIN results.id FROM competitions JOIN results ON results.competition_id = competitions.id AND competitions.is_4_pad"
  end

  private def require_four_pad_filterable_event!
    return if Event::FOUR_PAD_FILTERABLE_EVENT_IDS.include?(params[:event_id])

    raise WcaExceptions::BadApiParameter.new("4-pad rankings are only available for: #{Event::FOUR_PAD_FILTERABLE_EVENT_IDS.join(', ')}", json_property: :is_4_pad)
  end
end
