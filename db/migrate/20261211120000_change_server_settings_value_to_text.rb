# frozen_string_literal: true

class ChangeServerSettingsValueToText < ActiveRecord::Migration[8.1]
  def change
    reversible do |dir|
      dir.up { change_column :server_settings, :value, :text }
      dir.down { change_column :server_settings, :value, :string }
    end
  end
end
