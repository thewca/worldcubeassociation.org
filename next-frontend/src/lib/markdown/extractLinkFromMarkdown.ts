import type { Image, Parent, Root } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";

const markdownProcessor = unified().use(remarkParse);

const findFirstMarkdownImage = (parent: Parent): Image | null => {
  for (const child of parent.children) {
    if (child.type === "image") return child;

    if ("children" in child) {
      const image = findFirstMarkdownImage(child);
      if (image) return image;
    }
  }

  return null;
};

export function extractLinkFromMarkdown(markdown: string | null) {
  if (!markdown) return null;

  const tree = markdownProcessor.parse(markdown) as Root;
  const image = findFirstMarkdownImage(tree);

  return image ? { url: image.url, alt: image.alt ?? "" } : null;
}
