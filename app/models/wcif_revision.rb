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

  # Measured from creation, so a long editing session still leaves a revision every MERGE_WINDOW.
  def mergeable_by?(editing_user, oauth_application)
    anchor_name.nil? &&
      restored_from_revision_number.nil? &&
      edited_by == editing_user &&
      self.oauth_application == oauth_application &&
      created_at > MERGE_WINDOW.ago
  end

  def anchor!(name, performed_by)
    with_lock do
      next if name == anchor_name

      action = anchor_name.nil? ? :anchor : :rename
      too_many_anchors = action == :anchor && competition.wcif_revisions.where.not(anchor_name: nil).count >= MAX_ANCHORS
      raise WcaExceptions::BadApiParameter.new(I18n.t("competitions.wcif_revisions.errors.too_many_anchors", max_anchors: MAX_ANCHORS)) if too_many_anchors
      raise WcaExceptions::BadApiParameter.new(errors.full_messages.to_sentence) unless update(anchor_name: name)

      anchor_history_entries.create!(performed_by: performed_by, action: action, anchor_name: name)
    end
  end

  def remove_anchor!(performed_by)
    with_lock do
      raise WcaExceptions::BadApiParameter.new(I18n.t("competitions.wcif_revisions.errors.not_anchored")) if anchor_name.nil?

      update!(anchor_name: nil)
      anchor_history_entries.create!(performed_by: performed_by, action: :remove)
    end
  end

  # The keys Competition#set_wcif! imports or requires, minus the series, which non-admins cannot change once the competition is confirmed.
  RESTORABLE_WCIF_KEYS = %w[formatVersion id events schedule persons extensions competitorLimit].freeze

  # Results are left out, so a restore never deletes results entered since the revision.
  def restorable_wcif!
    wcif = JSON.parse(wcif_json).slice(*RESTORABLE_WCIF_KEYS)
    wcif_events = wcif["events"].map do |wcif_event|
      wcif_event.merge("rounds" => wcif_event["rounds"].map { it.except("results") })
    end

    restored_round_ids = wcif_events.flat_map { it["rounds"].pluck("id") }
    dropped_rounds = competition.rounds.includes(:competition_event).where(id: LiveResult.select(:round_id)).reject { restored_round_ids.include?(it.wcif_id) }
    raise WcaExceptions::BadApiParameter.new(I18n.t("competitions.wcif_revisions.errors.removes_rounds_with_results", rounds: dropped_rounds.map(&:name).to_sentence)) if dropped_rounds.any?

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

  # The empty methods and include drop what User#serializable_hash adds by default, such as a delegate's email.
  USER_SERIALIZE_OPTIONS = { only: %w[id name], methods: [], include: [] }.freeze

  DEFAULT_SERIALIZE_OPTIONS = {
    only: %w[revision_number anchor_name restored_from_revision_number created_at updated_at],
    include: {
      edited_by: USER_SERIALIZE_OPTIONS,
      oauth_application: { only: %w[id name] },
      anchor_history_entries: {
        only: %w[action anchor_name created_at],
        include: { performed_by: USER_SERIALIZE_OPTIONS },
      },
    },
  }.freeze

  def serializable_hash(options = nil)
    super(DEFAULT_SERIALIZE_OPTIONS.merge(options || {}))
  end
end
