# frozen_string_literal: true

class WcifRevision < ApplicationRecord
  MAX_REVISIONS = 50
  MAX_ANCHORS = 10
  MERGE_WINDOW = 120.seconds

  belongs_to :competition
  belongs_to :edited_by, class_name: "User"
  # Not present when the WCIF was edited through the website itself, or the app was deleted since.
  belongs_to :oauth_application, class_name: "Doorkeeper::Application", optional: true
  has_many :anchor_history_entries, -> { order(:id) }, class_name: "WcifAnchorHistoryEntry", dependent: :delete_all, inverse_of: :wcif_revision

  has_one_attached :wcif_file

  validates :anchor_name, length: { maximum: 255 }

  # The merge window is measured from creation, so a long editing session is still split into one revision per MERGE_WINDOW.
  # An anchored revision is a snapshot someone chose to keep, and a restored revision records what the restore wrote, so neither is merged into.
  def mergeable_by?(editing_user, oauth_application)
    anchor_name.nil? &&
      restored_from_revision_number.nil? &&
      edited_by == editing_user &&
      self.oauth_application == oauth_application &&
      created_at > MERGE_WINDOW.ago
  end

  def anchor!(name, anchored_by)
    with_lock do
      next if name == anchor_name

      action = anchor_name.nil? ? :anchor : :rename
      if action == :anchor && competition.wcif_revisions.where.not(anchor_name: nil).count >= MAX_ANCHORS
        raise WcaExceptions::BadApiParameter.new("Max number of #{MAX_ANCHORS} anchored revisions has been reached. Please remove an anchored revision and try again.")
      end
      raise WcaExceptions::BadApiParameter.new(errors.full_messages.to_sentence) unless update(anchor_name: name)

      anchor_history_entries.create!(anchored_by: anchored_by, action: action, anchor_name: name)
    end
  end

  def remove_anchor!(anchored_by)
    with_lock do
      raise WcaExceptions::BadApiParameter.new("This revision is not anchored.") if anchor_name.nil?

      update!(anchor_name: nil)
      anchor_history_entries.create!(anchored_by: anchored_by, action: :remove)
    end
  end

  # Competition#set_wcif! writes only these keys. The WCIF schema rejects some values that to_wcif writes for the other keys,
  #   such as a null registrationInfo.baseEntryFee, so restoring them would fail.
  # The series is left out because restoring it fails for non-admins once the competition is confirmed,
  #   and drops the sibling competitions that were hidden when the revision was saved.
  RESTORABLE_WCIF_KEYS = %w[formatVersion id events schedule persons extensions competitorLimit].freeze

  # Restoring round results would delete every result entered since the revision was saved,
  #   and restoring without a round that has results now would delete that round with its results.
  def restorable_wcif
    wcif = JSON.parse(wcif_json).slice(*RESTORABLE_WCIF_KEYS)
    wcif_events = wcif["events"].map do |wcif_event|
      wcif_event.merge("rounds" => wcif_event["rounds"].map { it.except("results") })
    end

    restored_round_ids = wcif_events.flat_map { it["rounds"].pluck("id") }
    dropped_round_ids = competition.rounds.includes(:competition_event).where(id: LiveResult.select(:round_id)).map(&:wcif_id) - restored_round_ids
    raise WcaExceptions::BadApiParameter.new("This revision cannot be restored because it removes rounds that already have results: #{dropped_round_ids.join(', ')}") if dropped_round_ids.any?

    wcif.merge("events" => wcif_events)
  end

  def wcif_json
    ActiveSupport::Gzip.decompress(wcif_file.download)
  end

  def wcif_json=(json)
    wcif_file.attach(
      io: StringIO.new(ActiveSupport::Gzip.compress(json)),
      filename: "wcif.json.gz",
      content_type: "application/gzip",
    )
  end

  # Users are exposed with only their id and name, besides the class key that User#serializable_hash always adds.
  # The empty methods and include override the email, avatar and teams it adds by default.
  USER_SERIALIZE_OPTIONS = { only: %w[id name], methods: [], include: [] }.freeze

  DEFAULT_SERIALIZE_OPTIONS = {
    only: %w[revision_number anchor_name restored_from_revision_number created_at updated_at],
    include: {
      edited_by: USER_SERIALIZE_OPTIONS,
      # Only id and name: the uid and secret are the OAuth app's credentials.
      oauth_application: { only: %w[id name] },
      anchor_history_entries: {
        only: %w[action anchor_name created_at],
        include: { anchored_by: USER_SERIALIZE_OPTIONS },
      },
    },
  }.freeze

  def serializable_hash(options = nil)
    super(DEFAULT_SERIALIZE_OPTIONS.merge(options || {}))
  end
end
