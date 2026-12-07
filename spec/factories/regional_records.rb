# frozen_string_literal: true

FactoryBot.define do
  factory :regional_record do
    result
    record_type { "single" }
    record_scope { :national }
    value { 1 }
    event_id { result.event_id }
    country_id { result.country_id }
    continent_id { Country.c_find(country_id).continent_id }
    record_timestamp { Date.today }
  end
end
