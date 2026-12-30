import { createHash } from "node:crypto";
import { visit, SKIP } from "unist-util-visit";

export const sourceVersion = (source) => createHash("sha1").update(source).digest("hex").slice(0, 12);

// Figures, formulas and code: no text to tag, so they get a wrapper that carries the source.
const WRAPPED = new Set(["mdxJsxFlowElement", "math", "code"]);

// Editor only: tag each block of text with the markdown it came from, so the page can
// offer that exact source for editing (components/dev/InlineEditor.tsx).
export default function remarkEditSource() {
  return (tree, file) => {
    const source = String(file);
    let version = sourceVersion(source); // goes on the first block, so the page shows which save it has
    const tag = (node, from, to) => {
      const start = from?.position?.start.offset;
      const end = to?.position?.end.offset;
      if (start === undefined || end === undefined) return;
      node.data ??= {};
      node.data.hProperties = { ...node.data.hProperties, "data-edit-at": start, "data-edit-source": source.slice(start, end) };
      if (version) node.data.hProperties["data-edit-version"] = version;
      version = undefined;
    };
    visit(tree, (node, _i, parent) => {
      if (node.type === "paragraph") {
        // Tight lists render no <p>, so the list item carries the tag instead.
        const target = parent?.type === "listItem" && !parent.spread ? parent : node;
        tag(target, node, node);
        return SKIP;
      }
      if ((node.type === "heading" || node.type === "tableCell") && node.children.length) {
        tag(node, node.children[0], node.children.at(-1));
        return SKIP;
      }
    });
    tree.children = tree.children.map((node) => {
      if (!WRAPPED.has(node.type)) return node;
      const wrapper = { type: "editBlock", data: { hName: "div", hProperties: { "data-edit-block": "" } }, children: [node] };
      tag(wrapper, node, node);
      return wrapper;
    });
  };
}

// The [start, end] of the source to cut when the block at `from`..`to` is deleted, in whole lines.
// `what` is "table" for the whole table around a cell; otherwise a cell means its row.
export function removalRange(tree, source, from, to, what) {
  const trail = [];
  for (let node = tree; node; ) {
    trail.push(node);
    node = node.children?.find((c) => c.position && c.position.start.offset <= from && c.position.end.offset >= to);
  }
  const wanted = what === "table" ? ["table"] : ["tableRow", "paragraph", "heading", ...WRAPPED];
  let i = trail.findIndex((n) => wanted.includes(n.type) && (n.type !== "mdxJsxFlowElement" || n.position.start.offset === from));
  if (i < 1) return null;
  if (trail[i].type === "tableRow" && trail[i - 1].children[0] === trail[i]) return null; // a table needs its header
  // The first paragraph of a list item goes with its bullet, and an emptied container goes too.
  while (i > 1 && trail[i].type !== "tableRow" && (trail[i - 1].children.length === 1 || (trail[i - 1].type === "listItem" && trail[i - 1].children[0] === trail[i]))) i--;

  const start = source.lastIndexOf("\n", trail[i].position.start.offset - 1) + 1;
  const newline = source.indexOf("\n", trail[i].position.end.offset);
  let end = newline === -1 ? source.length : newline + 1;
  // Leave one blank line, not two, where the block was.
  if (start === 0 || /\n[ \t]*\n$/.test(source.slice(0, start))) end += source.slice(end).match(/^([ \t]*\n)*/)[0].length;
  return [start, end];
}
