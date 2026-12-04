# frozen_string_literal: true

class LiveRecord < ApplicationRecord
  enum :record_scope, RegionalRecord.record_scopes, prefix: true
  enum :record_type, RegionalRecord.record_types, prefix: true

  belongs_to :live_result
end
