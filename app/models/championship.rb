# frozen_string_literal: true

class Championship < ApplicationRecord
  include Comparable

  CHAMPIONSHIP_TYPE_WORLD = "world"
  MAJOR_CHAMPIONSHIP_TYPES = [
    CHAMPIONSHIP_TYPE_WORLD,
    *Continent::REAL_CONTINENT_IDS,
  ].freeze
  CHAMPIONSHIP_TYPES = [
    *MAJOR_CHAMPIONSHIP_TYPES,
    *Country::WCA_COUNTRY_ISO_CODES,
    *EligibleCountryIso2ForChampionship::CHAMPIONSHIP_TYPES,
  ].freeze

  belongs_to :competition
  has_many :eligible_country_iso2s_for_championship, class_name: "EligibleCountryIso2ForChampionship", foreign_key: :championship_type, primary_key: :championship_type, inverse_of: :championship
  validates :championship_type, uniqueness: { scope: :competition_id, case_sensitive: false },
                                inclusion: { in: CHAMPIONSHIP_TYPES }

  def name
    I18nUtils.translate_message(name_message)
  end

  def name_message
    return { key: 'competitions.competition_form.championship_types.world' } if world?

    return { key: 'competitions.competition_form.championship_types.greater_china' } if greater_china?

    return { key: 'competitions.competition_form.championship_types.continental', params: { continent: continent.name_message } } if continent

    return { key: 'competitions.competition_form.championship_types.national', params: { country: country.name_message } } if country

    { key: 'competitions.competition_form.championship_types.generic', params: { type: championship_type } }
  end

  def country
    Country.c_find_by_iso2(championship_type)
  end

  def greater_china?
    championship_type == "greater_china"
  end

  def continent
    Continent.c_find(championship_type)
  end

  def world?
    championship_type == "world"
  end

  def to_a
    [
      world? ? 0 : 1,
      continent ? 0 : 1,
      greater_china? ? 0 : 1,
      country ? 0 : 1,
    ]
  end

  def <=>(other)
    self.to_a <=> other.to_a
  end
end
