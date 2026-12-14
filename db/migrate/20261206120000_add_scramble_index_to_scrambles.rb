# frozen_string_literal: true

class AddScrambleIndexToScrambles < ActiveRecord::Migration[8.1]
  def change
    # Scrambles are TEXT, so MySQL needs a prefix length. 64 characters tell scrambles apart
    # well enough that an equality lookup reads about one row on average, and keep the index
    # small even for Multi-Blind rows that hold a whole scramble set.
    add_index :scrambles, :scramble, length: 64, algorithm: :inplace
  end
end
