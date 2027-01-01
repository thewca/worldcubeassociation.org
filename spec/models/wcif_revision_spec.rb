# frozen_string_literal: true

require 'rails_helper'

RSpec.describe WcifRevision do
  let(:competition) { create(:competition, :with_delegate, :visible) }
  let(:delegate) { competition.delegates.first }
  let(:other_user) { create(:user) }
  let(:wcif_json) { "{}" }
  let(:revision) { competition.wcif_revisions.create!(revision_number: 1, edited_by: delegate, wcif_json: wcif_json) }

  describe "#anchor!" do
    it "anchors the revision and logs who did it" do
      revision.anchor!("Before Groupifier import", delegate)

      expect(revision.reload.anchor_name).to eq "Before Groupifier import"
      entry = revision.anchor_history_entries.sole
      expect(entry).to have_attributes(performed_by: delegate, action: "anchor", anchor_name: "Before Groupifier import")
    end

    it "renames an anchored revision" do
      revision.anchor!("Before Groupifier import", delegate)
      revision.anchor!("Final schedule", other_user)

      expect(revision.reload.anchor_name).to eq "Final schedule"
      expect(revision.anchor_history_entries.pluck(:performed_by_id, :action, :anchor_name)).to eq [
        [delegate.id, "anchor", "Before Groupifier import"],
        [other_user.id, "rename", "Final schedule"],
      ]
    end

    it "logs nothing when the name does not change" do
      revision.anchor!("Before Groupifier import", delegate)
      revision.anchor!("Before Groupifier import", other_user)

      expect(revision.anchor_history_entries.count).to eq 1
    end

    it "refuses a name that is too long" do
      expect { revision.anchor!("a" * 256, delegate) }.to raise_error(WcaExceptions::BadApiParameter)
      expect(revision.reload.anchor_name).to be_nil
    end

    it "refuses to anchor beyond the limit, but still allows renaming" do
      stub_const("WcifRevision::MAX_ANCHORS", 1)
      revision.anchor!("Before Groupifier import", delegate)
      other_revision = competition.wcif_revisions.create!(revision_number: 2, edited_by: delegate, wcif_json: "{}")

      expect { other_revision.anchor!("Final schedule", delegate) }.to raise_error(WcaExceptions::BadApiParameter)
      expect { revision.anchor!("Final schedule", delegate) }.not_to raise_error
    end
  end

  describe "#remove_anchor!" do
    it "removes the anchor and logs who did it" do
      revision.anchor!("Before Groupifier import", delegate)
      revision.remove_anchor!(other_user)

      expect(revision.reload.anchor_name).to be_nil
      expect(revision.anchor_history_entries.last).to have_attributes(performed_by: other_user, action: "remove", anchor_name: nil)
    end

    it "refuses a revision that is not anchored" do
      expect { revision.remove_anchor!(delegate) }.to raise_error(WcaExceptions::BadApiParameter)
    end
  end

  describe "#restorable_wcif!" do
    let(:wcif_json) do
      {
        "id" => competition.id,
        "series" => { "id" => "Series2026" },
        "registrationInfo" => { "baseEntryFee" => nil },
        "events" => [{ "id" => "333", "rounds" => [{ "id" => "333-r1", "results" => [{ "personId" => 1 }] }] }],
      }.to_json
    end

    it "keeps only what set_wcif! imports or requires, without the series and the round results" do
      expect(revision.restorable_wcif!).to eq(
        "id" => competition.id,
        "events" => [{ "id" => "333", "rounds" => [{ "id" => "333-r1" }] }],
      )
    end
  end
end
