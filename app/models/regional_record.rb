# frozen_string_literal: true

class RegionalRecord < ApplicationRecord
  enum :record_scope, %i[national continental world], prefix: true

  enum :record_type, { single: 'single', average: 'average' }, prefix: true

  belongs_to :result

  scope :in_continent, ->(continent) { record_scope_continental.where(continent_id: continent.id) }
  scope :in_country, ->(country) { record_scope_national.where(country_id: country.id) }
  scope :held_by_gender, ->(gender) { joins(result: :person).where(persons: { gender: gender }) }

  V1_SERIALIZE_OPTIONS = {
    only: %w[id event_id record_type value record_date result_id],
  }.freeze

  # Ties are kept, so an event can have several current records of the same type.
  # The minimum is taken within the relation this is called on, so apply it after
  # narrowing to one region but before filtering by the record holder.
  def self.current
    current_values = group(:event_id, :record_type).select(:event_id, :record_type, arel_table[:value].minimum)

    where("(regional_records.event_id, regional_records.record_type, regional_records.value) IN (#{current_values.to_sql})")
  end
end
