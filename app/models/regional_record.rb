# frozen_string_literal: true

class RegionalRecord < ApplicationRecord
  enum :record_scope, %i[national continental world], prefix: true

  enum :record_type, { single: 'single', average: 'average' }, prefix: true

  belongs_to :result
end
