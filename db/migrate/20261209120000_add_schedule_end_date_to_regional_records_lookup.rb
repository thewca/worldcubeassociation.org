# frozen_string_literal: true

class AddScheduleEndDateToRegionalRecordsLookup < ActiveRecord::Migration[8.1]
  def change
    add_column :regional_records_lookup, :schedule_end_date, :date, after: :competition_end_date
  end
end
