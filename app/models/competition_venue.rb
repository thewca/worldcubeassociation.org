# frozen_string_literal: true

class CompetitionVenue < ApplicationRecord
  belongs_to :competition
  has_many :venue_rooms, dependent: :destroy
  has_many :wcif_extensions, as: :extendable, dependent: :delete_all

  belongs_to :country, foreign_key: :country_iso2, primary_key: :iso2, inverse_of: :competition_venues
  has_one :continent, through: :country

  delegate :continent, to: :country, allow_nil: true

  validates :name, presence: true
  validates :wcif_id, numericality: { only_integer: true }
  validates :latitude_microdegrees, presence: true
  validates :longitude_microdegrees, presence: true
  validates :timezone_id, inclusion: { in: Country::SUPPORTED_TIMEZONES }

  def country
    Country.c_find_by_iso2(self.country_iso2)
  end

  def load_wcif!(wcif)
    update!(CompetitionVenue.wcif_to_attributes(wcif))
    new_rooms = wcif["rooms"].map do |room_wcif|
      room = venue_rooms.find { |r| r.wcif_id == room_wcif["id"] } || venue_rooms.build
      room.load_wcif!(room_wcif)
    end
    self.venue_rooms = new_rooms
    WcifExtension.update_wcif_extensions!(self, wcif["extensions"]) if wcif["extensions"]
    self
  end

  def backfill_competition_info!
    self.assign_attributes(
      name: competition.venue,
      country_iso2: competition.country_iso2,
    )
  end

  def backfill_competition_coordinates!(maximum_distance_km = nil)
    return unless maximum_distance_km.nil? || self.competition_distance_km < maximum_distance_km

    inferred_tz = TZF.tz_name(
      competition.latitude_degrees,
      competition.longitude_degrees,
    )

    self.assign_attributes(
      latitude_microdegrees: competition.latitude_microdegrees,
      longitude_microdegrees: competition.longitude_microdegrees,
      timezone_id: inferred_tz,
    )
  end

  def competition_distance_km
    mock_venue_comp = Competition.new(
      latitude_microdegrees: self.latitude_microdegrees,
      longitude_microdegrees: self.longitude_microdegrees,
    )

    self.competition.kilometers_to(mock_venue_comp)
  end

  def latitude_degrees
    latitude_microdegrees / 1e6
  end

  def latitude_radians
    GeoCalculation.to_radians latitude_degrees
  end

  def longitude_degrees
    longitude_microdegrees / 1e6
  end

  def longitude_radians
    GeoCalculation.to_radians longitude_degrees
  end

  def all_activities
    venue_rooms.flat_map(&:all_activities).sort_by(&:start_time)
  end

  def top_level_activities
    venue_rooms.flat_map(&:schedule_activities)
  end

  def kilometers_to(competition)
    GeoCalculation.haversine_distance_km(
      self.latitude_radians,
      self.longitude_radians,
      competition.latitude_radians,
      competition.longitude_radians,
    )
  end

  def to_wcif
    {
      "id" => wcif_id,
      "name" => name,
      "latitudeMicrodegrees" => latitude_microdegrees,
      "longitudeMicrodegrees" => longitude_microdegrees,
      "countryIso2" => country_iso2,
      "timezone" => timezone_id,
      "rooms" => venue_rooms.map(&:to_wcif),
      "extensions" => wcif_extensions.map(&:to_wcif),
    }
  end

  def self.wcif_json_schema
    {
      "type" => "object",
      "properties" => {
        "id" => { "type" => "integer" },
        "name" => { "type" => "string" },
        "latitudeMicrodegrees" => { "type" => "integer" },
        "longitudeMicrodegrees" => { "type" => "integer" },
        "countryIso2" => { "type" => "string" },
        "timezone" => { "type" => "string", "enum" => Country::SUPPORTED_TIMEZONES },
        "rooms" => { "type" => "array", "items" => VenueRoom.wcif_json_schema },
        "extensions" => { "type" => "array", "items" => WcifExtension.wcif_json_schema },
      },
      "required" => %w[id name latitudeMicrodegrees countryIso2 longitudeMicrodegrees timezone rooms],
    }
  end

  def self.wcif_to_attributes(wcif)
    {
      wcif_id: wcif["id"],
      name: wcif["name"],
      country_iso2: wcif["countryIso2"],
      latitude_microdegrees: wcif["latitudeMicrodegrees"],
      longitude_microdegrees: wcif["longitudeMicrodegrees"],
      timezone_id: wcif["timezone"],
    }
  end
end
