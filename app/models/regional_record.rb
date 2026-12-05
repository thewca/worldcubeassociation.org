# frozen_string_literal: true

class RegionalRecord < ApplicationRecord
  enum :record_scope, {
    national: 0,
    continental: 1,
    world: 2,
  }, prefix: true

  enum :record_type, { single: 'single', average: 'average' }, prefix: true

  belongs_to :result
end
