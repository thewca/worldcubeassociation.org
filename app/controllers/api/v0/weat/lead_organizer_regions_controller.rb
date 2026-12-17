# frozen_string_literal: true

class Api::V0::Weat::LeadOrganizerRegionsController < Api::V0::ApiController
  REGION_TYPES = {
    "Country" => Country::WCA_COUNTRY_IDS,
    "Continent" => Continent::REAL_CONTINENT_IDS,
  }.freeze

  before_action :current_user_can_manage_lead_organizer_regions!
  private def current_user_can_manage_lead_organizer_regions!
    raise WcaExceptions::NotPermitted.new("Not allowed to manage Lead Organizer regions") unless current_user&.can_manage_lead_organizer_regions?
  end

  def index
    render json: ServerSetting.lead_organizer_regions
  end

  def create
    region_id = params.expect(:region_id)
    region_type = REGION_TYPES.find { |_, region_ids| region_ids.include?(region_id) }&.first
    raise WcaExceptions::BadApiParameter.new("#{region_id} is not a country or continent") if region_type.nil?

    effective_date = Date.safe_parse(params.expect(:effective_date))
    raise WcaExceptions::BadApiParameter.new("Effective date must be a date like 2027-01-01") if effective_date.nil?

    setting = lead_organizer_regions_setting!
    setting.with_lock do
      pilot_regions = setting.as_hash
      raise WcaExceptions::BadApiParameter.new("#{region_id} is already in the pilot") if pilot_regions.key?(region_id)

      save_pilot_regions!(setting, pilot_regions.merge(region_id => { "type" => region_type, "effective_date" => effective_date.iso8601 }))
    end
  end

  def destroy
    region_id = params.expect(:id)

    setting = lead_organizer_regions_setting!
    setting.with_lock do
      pilot_regions = setting.as_hash
      raise WcaExceptions::NotFound.new("#{region_id} is not in the pilot") unless pilot_regions.key?(region_id)

      save_pilot_regions!(setting, pilot_regions.except(region_id))
    end
  end

  private def lead_organizer_regions_setting!
    ServerSetting.create_or_find_by!(name: ServerSetting::LEAD_ORGANIZER_REGIONS) { it.value = {}.to_json }
  end

  private def save_pilot_regions!(setting, pilot_regions)
    setting.update!(value: pilot_regions.to_json)
    render json: pilot_regions
  end
end
