# frozen_string_literal: true

require 'rails_helper'
require 'i18n/tasks'
require 'i18n-js'

RSpec.describe 'I18n' do
  let(:i18n) { I18n::Tasks::BaseTask.new }
  let(:missing_keys) { i18n.missing_keys(locales: [:en]) }
  let(:unused_keys) { i18n.unused_keys(locales: [:en]) }

  it 'does not have missing keys' do
    expect(missing_keys).to be_empty, "Missing #{missing_keys.leaves.count} i18n keys\n#{missing_keys.inspect}\nYou can also run `i18n-tasks missing -l en' to show them"
  end

  it 'does not have unused keys' do
    expect(unused_keys).to be_empty, "#{unused_keys.leaves.count} unused i18n keys\n#{unused_keys.inspect}\nYou can also run `i18n-tasks unused -l en' to show them"
  end

  it 'exports all keys used in app/webpacker via config/i18n.yml' do
    config = I18nJS.load_config_file(Rails.root.join('config/i18n.yml'))
    patterns = config.dig('translations', 0, 'patterns')
    all_en = I18nJS.translations[:en]
    exported_en = Glob.filter({ en: all_en }, patterns)[:en]

    webpacker_keys = i18n.used_tree.leaves.filter_map do |node|
      next unless node.data[:occurrences].any? { it.path.start_with?('app/webpacker/') }

      node.full_key(root: false)
    end

    missing_from_export = webpacker_keys.select do |key|
      parts = key.split('.').map(&:to_sym)
      next false if all_en.dig(*parts).nil?

      exported_en.dig(*parts).nil?
    end

    expect(missing_from_export).to be_empty,
                                   "Keys used in app/webpacker/ are not exported by config/i18n.yml:\n#{missing_from_export.sort.join("\n")}"
  end

  I18n.available_locales.each do |locale|
    it "#{locale} defines time_format correctly" do
      time_format = I18n.t("common.time_format", locale: locale, default: nil)
      allowed_values = [
        "12h",
        "24h",

        # It's ok if the translation doesn't define a value for time_format, because
        # we'll fall back to the English setting.
        nil,
      ]
      expect(allowed_values).to include time_format
    end
  end

  it "English country translations, database names, all match the names in wca-states.json" do
    Country::WCA_STATES_JSON["states_lists"].map do |list|
      list["states"].map do |state|
        state_id = state["id"] || I18n.transliterate(state["name"]).tr("'", "_")
        country = Country.find(state_id)
        db_name = country.read_attribute(:name)
        wca_regs_name = state["name"]
        i18n_en_name = country.name
        expect(i18n_en_name).to eq wca_regs_name
        expect(db_name).to eq wca_regs_name
      end
    end
  end
end
