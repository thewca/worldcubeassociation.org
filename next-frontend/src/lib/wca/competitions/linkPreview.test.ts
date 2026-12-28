import { afterEach, expect, it, vi } from "vitest";
import { getCompetitionPreviewImage } from "./linkPreview";

function previewImage(url: string) {
  return getCompetitionPreviewImage({
    name: "Paris Open",
    information: `![](${url})`,
  });
}

afterEach(() => vi.unstubAllEnvs());

it("resolves a relative image and uses the competition name as missing alt text", () => {
  vi.stubEnv("BETTER_AUTH_URL", "https://example.org");
  expect(previewImage("/banner.png")).toEqual({
    url: "https://example.org/banner.png",
    alt: "Paris Open",
  });
});

it.each(["mailto:info@example.org", "data:text/plain,abc", "https://["])(
  "rejects the preview image URL %s",
  (url) => {
    expect(previewImage(url)).toBeUndefined();
  },
);
