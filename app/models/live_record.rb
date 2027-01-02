# frozen_string_literal: true

class LiveRecord < ApplicationRecord
  enum :record_scope, RegionalRecord.record_scopes, prefix: true
  enum :record_type, RegionalRecord.record_types, prefix: true

  belongs_to :live_result

  delegate :name, :country_iso2, :round_wcif_id, :competition_id, :competition_name, :competition_scoretaking_software, to: :live_result

  DEFAULT_SERIALIZE_OPTIONS = {
    only: %w[id record_type value event_id],
    methods: %w[record_tag competition_id competition_name competition_scoretaking_software round_wcif_id name country_iso2],
  }.freeze

  def record_tag
    Live::Records.marker_for({ record_scope: LiveRecord.record_scopes[record_scope], continent_id: continent_id })
  end
end
