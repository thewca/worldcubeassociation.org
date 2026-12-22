# frozen_string_literal: true

class Api::V1::Results::RecordsController < Api::V1::ApiController
  REGION_WORLD = "world"
  VIEW_CURRENT = "current"
  VIEW_HISTORY = "history"
  VIEWS = [VIEW_CURRENT, VIEW_HISTORY].freeze

  RESULT_INCLUDES = [:result_attempts, { round: :linked_round, competition: :championships }].freeze

  # Records are public data
  skip_before_action :require_user!

  def index
    view = params.fetch(:view, VIEW_CURRENT)
    raise WcaExceptions::BadApiParameter.new("Unknown view: #{view}", json_property: "view") if VIEWS.exclude?(view)

    gender = params[:gender]
    raise WcaExceptions::BadApiParameter.new("Unknown gender: #{gender}", json_property: "gender") if gender.present? && Person.genders.exclude?(gender)

    records = records_in_region(params.fetch(:region, REGION_WORLD))
    records = records.where(event_id: params[:event_id]) if params[:event_id].present?
    records = view == VIEW_HISTORY ? records.order(record_date: :desc, id: :desc) : records.current.order(:record_date, :id)
    records = records.held_by_gender(gender) if gender.present?

    return unless stale?(records, public: true)

    if ActiveRecord::Type::Boolean.new.cast(params[:include_results])
      render json: records.includes(result: RESULT_INCLUDES).as_json(
        **RegionalRecord::V1_SERIALIZE_OPTIONS,
        include: { result: Result::V1_STANDALONE_SERIALIZE_OPTIONS },
      )
    else
      render json: records.as_json(RegionalRecord::V1_SERIALIZE_OPTIONS)
    end
  end

  private def records_in_region(region)
    return RegionalRecord.record_scope_world if region == REGION_WORLD

    continent = Continent.c_find(region)
    return RegionalRecord.in_continent(continent) if continent.present?

    country = Country.c_find_by_iso2(region)
    return RegionalRecord.in_country(country) if country.present?

    raise WcaExceptions::BadApiParameter.new("Unknown region: #{region}", json_property: "region")
  end
end
