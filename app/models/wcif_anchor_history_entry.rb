# frozen_string_literal: true

class WcifAnchorHistoryEntry < ApplicationRecord
  enum :action, {
    anchor: "anchor",
    rename: "rename",
    remove: "remove",
  }, prefix: true

  belongs_to :wcif_revision
  belongs_to :performed_by, class_name: "User"
end
