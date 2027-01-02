# frozen_string_literal: true

require 'json'

module PanelConfig
  PANELS_FILE = File.join(__dir__, 'static_data', 'panels.json')
  DATA = ::JSON.parse(File.read(PANELS_FILE)).freeze

  PANEL_PAGES = DATA['pages'].to_h { |slug, page| [page['key'].to_sym, slug] }.freeze

  MIGRATED_PANEL_PAGES = DATA['pages'].filter_map { |slug, page| slug if page['migrated'] }.freeze

  ALL_PAGE_SLUGS = PANEL_PAGES.values.freeze

  PANEL_LIST = DATA['panels'].to_h do |panel_id, panel|
    [
      panel_id.to_sym,
      {
        name: panel['name'],
        pages: panel['allPages'] ? ALL_PAGE_SLUGS : panel['pages'],
      },
    ]
  end.freeze

  def self.opens_in_next?(panel_id)
    first_page = PANEL_LIST.dig(panel_id.to_sym, :pages)&.first
    MIGRATED_PANEL_PAGES.include?(first_page)
  end
end
