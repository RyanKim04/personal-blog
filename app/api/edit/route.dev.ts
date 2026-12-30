import fs from "node:fs/promises";
import path from "node:path";
import { compile, createProcessor } from "@mdx-js/mdx";
import matter from "gray-matter";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { removalRange, sourceVersion } from "@/lib/mdx/remark-edit-source.mjs";

// Saves edits from components/dev/InlineEditor.tsx into content/posts/<slug>/index.mdx.
// The .dev.ts extension is only a route when BLOG_EDITOR=1 (next.config.mjs), so production
// builds never contain it. MDX can run code, so only this machine may write: `npm run dev`
// binds to localhost, and the checks below reject requests made by other websites.

type Body = { slug: string; undo?: boolean; remove?: "block" | "table"; field?: string; at?: number; original?: string; text?: string };
type Change = { before: string; after: string };

const remarkPlugins = [remarkFrontmatter, remarkGfm, remarkMath];
const FIELDS = new Set(["title", "subtitle"]);
const store = globalThis as typeof globalThis & { __blogEdits?: Map<string, Change[]> };
const history = (store.__blogEdits ??= new Map());

const fail = (status: number, error: string) => Response.json({ error }, { status });

function isLocal(request: Request) {
  const host = request.headers.get("host") ?? "";
  return (
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    request.headers.get("origin") === `http://${host}` &&
    request.headers.get("content-type") === "application/json"
  );
}

function replaceField(source: string, field: string, original: string, text: string) {
  if (String(matter(source, {}).data[field] ?? "") !== original) return null;
  const value = text.replace(/\s+/g, " ");
  const write = (yaml: string) => source.replace(new RegExp(`^${field}:.*$`, "m"), () => `${field}: ${yaml}`);
  try {
    const plain = write(value);
    if (matter(plain, {}).data[field] === value) return plain;
  } catch {} // not valid as plain YAML, so quote it
  return write(JSON.stringify(value));
}

function locate(source: string, at: number, original: string) {
  if (source.slice(at, at + original.length) === original) return at;
  // An earlier edit moved things: accept the block only if it is still unambiguous.
  const start = source.indexOf(original);
  return start === -1 || source.indexOf(original, start + 1) !== -1 ? null : start;
}

function replaceBlock(source: string, at: number, original: string, text: string) {
  const start = locate(source, at, original);
  return start === null ? null : source.slice(0, start) + text + source.slice(start + original.length);
}

function removeBlock(source: string, at: number, original: string, what: string) {
  const from = locate(source, at, original);
  if (from === null) return null;
  const range = removalRange(createProcessor({ remarkPlugins }).parse(source), source, from, from + original.length, what);
  return range && source.slice(0, range[0]) + source.slice(range[1]);
}

export async function POST(request: Request) {
  if (process.env.BLOG_EDITOR !== "1" || !isLocal(request)) return fail(403, "Editing only works on this computer.");
  const { slug, undo, remove, field, at, original, text }: Body = await request.json();
  if (typeof slug !== "string" || !/^[\w-]+$/.test(slug)) return fail(400, "Unknown post.");
  const file = path.join(process.cwd(), "content/posts", slug, "index.mdx");
  const source = await fs.readFile(file, "utf8").catch(() => null);
  if (source === null) return fail(404, "Unknown post.");
  const changes = history.get(slug) ?? [];

  if (undo) {
    const last = changes.at(-1);
    if (!last) return fail(409, "Nothing to undo.");
    if (last.after !== source) return fail(409, "The file changed somewhere else since that edit, so it can't be undone here.");
    await fs.writeFile(file, last.before);
    changes.pop();
    return Response.json({ undo: changes.length, version: sourceVersion(last.before) });
  }

  if (typeof original !== "string" || !original || (!remove && typeof text !== "string")) return fail(400, "Missing text.");
  const next = text?.trim() ?? "";
  if (!remove && !next) return fail(400, field ? "The text is empty." : "The text is empty. Use Delete to remove it.");
  let after: string | null;
  if (remove) {
    after = field === undefined ? removeBlock(source, Number(at), original, remove) : null;
  } else if (field !== undefined) {
    if (!FIELDS.has(field)) return fail(400, "Unknown field.");
    after = replaceField(source, field, original, next);
  } else {
    after = replaceBlock(source, Number(at), original, next);
  }
  if (after === null) return fail(409, "The file changed since this page loaded. Copy your text, reload, and try again.");

  try {
    await compile(after, { remarkPlugins });
  } catch (e) {
    return fail(422, `Not saved, because the page would break: ${e instanceof Error ? e.message : e}`);
  }
  if (after !== source) {
    await fs.writeFile(file, after);
    history.set(slug, [...changes, { before: source, after }].slice(-100));
  }
  return Response.json({ undo: history.get(slug)?.length ?? 0, version: sourceVersion(after) });
}
