# frozen_string_literal: true

FactoryBot.define do
  factory :regional_record do
    result
    record_type { :single }
    record_scope { :world }
    value { record_type.to_s == "single" ? result.best : result.average }
    event_id { result.event_id }
    country_id { result.country_id }
    continent_id { Country.c_find(country_id).continent_id }
    record_date { result.competition.end_date }
  end
end
