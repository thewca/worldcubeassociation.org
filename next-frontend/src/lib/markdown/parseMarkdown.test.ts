import { expect, it } from "vitest";
import {
  extractFirstImageFromMarkdown,
  markdownToPlainText,
} from "./parseMarkdown";

it("keeps the first image and its alt text when its definition comes later", () => {
  const markdown =
    "![Paris][banner]\n\n![Other](/other.png)\n\n[banner]: /paris.png";
  expect(extractFirstImageFromMarkdown(markdown)).toEqual({
    url: "/paris.png",
    alt: "Paris",
  });
});

it("ignores image syntax inside code and ordinary links", () => {
  expect(
    extractFirstImageFromMarkdown("`![Example](/example.png)` [Site](/)"),
  ).toBeUndefined();
});

it("keeps the venue text without link or emphasis markup", () => {
  expect(markdownToPlainText("[**Salle A**](https://example.org)")).toBe(
    "Salle A",
  );
});
