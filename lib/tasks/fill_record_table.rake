# frozen_string_literal: true

namespace :records do
  desc "Fills regional_records table from the record markers currently stored on results"
  task fill_records_table: [:environment] do
    CheckRegionalRecords.sync_regional_records
  end
end
