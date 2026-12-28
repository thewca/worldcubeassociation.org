# frozen_string_literal: true

require "rails_helper"

RSpec.describe MarkdownHelper do
  describe "#md" do
    it "turns the custom youtube markup into an embed video" do
      expect(helper.md("youtube(https://www.youtube.com/watch?v=VIDEO)")).to include(
        "<iframe width='640' height='390' frameborder='0' src='https://www.youtube.com/embed/VIDEO'></iframe>",
      )
    end

    it "embeds youtube links that carry other query parameters before the video" do
      expect(helper.md("youtube(https://youtube.com/watch?feature=share&v=VIDEO)")).to include(
        "<iframe width='640' height='390' frameborder='0' src='https://www.youtube.com/embed/VIDEO'></iframe>",
      )
    end

    it "does not embed links to other sites" do
      expect(helper.md("youtube(https://evil.example/watch?v=VIDEO)")).not_to include("<iframe")
    end

    it "does not embed links that only pretend to be on youtube" do
      expect(helper.md("youtube(https://www.youtube.com.evil.example/watch?v=VIDEO)")).not_to include("<iframe")
    end

    it "does not embed javascript links" do
      expect(helper.md("youtube([video](javascript:alert`1`))")).not_to include("<iframe")
    end

    it "with table of contents, generates links to every header" do
      expect(helper.md("# Foo Bar", toc: true)).to eq '<ul>
<li>
<a href="#foo-bar">Foo Bar</a>
</li>
</ul>
<h1><span id=\'foo-bar\' class=\'anchorable\'><a href=\'#foo-bar\'><span class=\'icon linkify\'></span></a> Foo Bar</span></h1>
'
    end
  end
end
