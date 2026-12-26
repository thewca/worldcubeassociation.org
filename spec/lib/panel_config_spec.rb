# frozen_string_literal: true

require 'rails_helper'

RSpec.describe PanelConfig do
  describe '.opens_in_next?' do
    it 'returns true when the first page of the panel is migrated' do
      expect(described_class.opens_in_next?(:wic)).to be true
    end

    it 'returns false when the first page of the panel is not migrated' do
      expect(described_class.opens_in_next?(:board)).to be false
      expect(described_class.opens_in_next?(:volunteer)).to be false
    end
  end

  describe 'consistency' do
    it 'only references defined page slugs in PANEL_LIST' do
      all_slugs = described_class::PANEL_PAGES.values

      described_class::PANEL_LIST.each_value do |panel|
        expect(panel[:pages] - all_slugs).to be_empty
      end
    end
  end
end
