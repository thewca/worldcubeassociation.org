import type { Nodes } from "mdast";
import { toString } from "mdast-util-to-string";
import remarkParse from "remark-parse";
import { unified } from "unified";

const markdownProcessor = unified().use(remarkParse);

export function markdownToPlainText(markdown: string) {
  return toString(markdownProcessor.parse(markdown), { includeHtml: false });
}

function* walk(node: Nodes): Generator<Nodes> {
  yield node;
  if ("children" in node) {
    for (const child of node.children) yield* walk(child);
  }
}

export function extractFirstImageFromMarkdown(markdown: string | null) {
  if (!markdown) return undefined;

  const tree = markdownProcessor.parse(markdown);
  for (const node of walk(tree)) {
    if (node.type === "image") return { url: node.url, alt: node.alt ?? "" };
    if (node.type === "imageReference") {
      for (const definition of walk(tree)) {
        if (
          definition.type === "definition" &&
          definition.identifier === node.identifier
        ) {
          return { url: definition.url, alt: node.alt ?? "" };
        }
      }
    }
  }
  return undefined;
}
