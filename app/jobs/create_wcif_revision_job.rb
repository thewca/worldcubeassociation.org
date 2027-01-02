# frozen_string_literal: true

class CreateWcifRevisionJob < ApplicationJob
  def perform(competition, editing_user, oauth_application, restored_from_revision_number: nil)
    wcif_json = competition.to_wcif(version: Competition::WCIF_VERSION_CATALOGUE[:latest]).to_json
    latest_revision = competition.wcif_revisions.last

    return if latest_revision.present? && latest_revision.wcif_json == wcif_json

    # Locked so the merge cannot overwrite a revision that WcifRevision#anchor! is anchoring.
    merged = restored_from_revision_number.nil? && latest_revision.present? && latest_revision.with_lock do
      latest_revision.mergeable_by?(editing_user, oauth_application) && latest_revision.update!(wcif_json: wcif_json)
    end

    unless merged
      competition.wcif_revisions.create!(
        # Two jobs picking the same number fail on the unique index, and the retry takes a fresh snapshot.
        revision_number: (latest_revision&.revision_number || 0) + 1,
        edited_by: editing_user,
        oauth_application: oauth_application,
        restored_from_revision_number: restored_from_revision_number,
        wcif_json: wcif_json,
      )
    end

    # Locked so WcifRevision#anchor! on a revision being pruned returns 404 instead of a false success.
    WcifRevision.transaction do
      competition.wcif_revisions.where(anchor_name: nil).reorder(revision_number: :desc).offset(WcifRevision::MAX_REVISIONS).lock.destroy_all
    end
  end
end
