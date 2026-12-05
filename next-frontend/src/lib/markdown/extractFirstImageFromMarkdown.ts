import type { Image, Parent } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";

const markdownProcessor = unified().use(remarkParse);

const findFirstMarkdownImage = (parent: Parent): Image | undefined => {
  for (const child of parent.children) {
    if (child.type === "image") return child;

    if ("children" in child) {
      const image = findFirstMarkdownImage(child);
      if (image) return image;
    }
  }

  return undefined;
};

export function extractFirstImageFromMarkdown(markdown: string | null) {
  if (!markdown) return undefined;

  const tree = markdownProcessor.parse(markdown);
  const image = findFirstMarkdownImage(tree);

  return image ? { url: image.url, alt: image.alt ?? "" } : undefined;
}
