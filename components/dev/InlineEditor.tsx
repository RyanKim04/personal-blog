"use client";

import katex from "katex";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./InlineEditor.module.css";

// Development only. Click a block to edit its markdown in place or delete it; saving writes to
// the post's index.mdx through app/api/edit/route.dev.ts.

type Target = { el: HTMLElement; host: HTMLElement; source: string; field?: string; at: number; math: boolean };
type Preview = { html: string; error: string };

const FONT = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "color"] as const;

// A display formula is edited as bare LaTeX; the $$ lines around it are put back on save.
const FENCED = /^\$\$[ \t]*\n([\s\S]*)\n[ \t]*\$\$$/;

function render(tex: string, last: string): Preview {
  if (!tex.trim()) return { html: "", error: "The formula is empty. Use Delete to remove it." };
  try {
    return { html: katex.renderToString(tex, { displayMode: true }), error: "" };
  } catch (e) {
    // Half-typed LaTeX: keep showing the last version that worked.
    return { html: last, error: e instanceof Error ? e.message.replace(/^KaTeX parse error: /, "") : "Invalid LaTeX." };
  }
}

export function InlineEditor({ slug }: { slug: string }) {
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Preview>({ html: "", error: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [undo, setUndo] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);

  const close = useCallback(() => {
    setTarget((t) => {
      if (t) {
        t.host.remove();
        t.el.style.removeProperty("display");
      }
      return null;
    });
  }, []);

  const send = useCallback(async (body: object) => {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/edit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUndo(data.undo);
      // Next.js doesn't tell the browser when a post recompiles, and a refresh sent too early
      // returns the old text. Refresh until the page shows the version that was just saved.
      for (let i = 0; i < 20; i++) {
        router.refresh();
        for (let j = 0; j < 5; j++) {
          await new Promise((r) => setTimeout(r, 60));
          const shown = document.querySelector<HTMLElement>("[data-edit-version]")?.dataset.editVersion;
          if (shown === data.version) return true;
        }
      }
      setMessage("Saved. Reload the page to see it.");
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn't save.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [slug, router]);

  const save = useCallback(async () => {
    if (!target || busy) return false;
    if (target.math && preview.error) return false;
    const next = target.math ? `$$\n${text.trim()}\n$$` : text.trim();
    if (next !== target.source) {
      const ok = await send({ field: target.field, at: target.at, original: target.source, text: next });
      if (!ok) return false;
    }
    close();
    return true;
  }, [target, text, preview, busy, send, close]);

  const remove = async (what: "block" | "table") => {
    if (target && !busy && (await send({ remove: what, at: target.at, original: target.source }))) close();
  };

  const open = useCallback((el: HTMLElement) => {
    const source = el.dataset.editSource ?? "";
    // List items and table cells need a sibling of the same kind to keep the layout.
    const host = document.createElement(/^(LI|TD|TH)$/.test(el.tagName) ? el.tagName : "div");
    host.className = styles.host;
    const from = getComputedStyle(el);
    for (const k of FONT) host.style[k] = from[k];
    el.after(host);
    el.style.display = "none";
    const tex = source.match(FENCED)?.[1];
    if (tex !== undefined) setPreview(render(tex, ""));
    setText(tex ?? source);
    setMessage("");
    setTarget({ el, host, source, field: el.dataset.editField, at: Number(el.dataset.editAt), math: tex !== undefined });
  }, []);

  useEffect(() => {
    if (!on) return;
    document.documentElement.classList.add(styles.editing);
    const click = async (e: MouseEvent) => {
      const hit = e.target as HTMLElement;
      if (hit.closest(`.${styles.host}, .${styles.bar}`)) return;
      const el = hit.closest<HTMLElement>("[data-edit-source]");
      if (!target && el && "editBlock" in el.dataset && hit.closest("button, input, textarea")) return; // the figure's own controls still work
      if (el) e.preventDefault(); // don't follow links while editing
      if (target && !(await save())) return;
      if (el?.isConnected) open(el);
    };
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("click", click, true);
      document.documentElement.classList.remove(styles.editing);
    };
  }, [on, target, save, open]);

  // Don't lose typing to a closed tab.
  useEffect(() => {
    if (!target || text.trim() === (target.source.match(FENCED)?.[1] ?? target.source).trim()) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [target, text]);

  useEffect(() => {
    const a = area.current;
    if (!target || !a) return;
    a.focus({ preventScroll: true });
    a.setSelectionRange(a.value.length, a.value.length);
  }, [target]);

  useLayoutEffect(() => {
    const a = area.current;
    if (!a) return;
    a.style.height = "auto";
    a.style.height = `${a.scrollHeight}px`;
  }, [target, text]);

  return (
    <>
      <div className={styles.bar}>
        {message && !target && <span role="alert">{message}</span>}
        {on && undo > 0 && !target && <button type="button" disabled={busy} onClick={() => send({ undo: true })}>Undo last change</button>}
        <button type="button" aria-pressed={on} disabled={busy} onClick={async () => { if (!on) setOn(true); else if (!target || (await save())) setOn(false); }}>
          {on ? "Done" : "Edit text"}
        </button>
      </div>
      {target && createPortal(
        <>
          {target.math && <div className={styles.preview} aria-label="Preview" dangerouslySetInnerHTML={{ __html: preview.html }} />}
          <textarea
            ref={area}
            className={target.math ? styles.latex : undefined}
            aria-label={target.math ? "LaTeX" : "Markdown"}
            spellCheck={!target.math}
            value={text}
            rows={1}
            onChange={(e) => {
              setText(e.target.value);
              if (target.math) setPreview((p) => render(e.target.value, p.html));
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return; // Korean input: Enter and Esc belong to the IME
              if (e.key === "Escape") { setMessage(""); close(); }
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
            }}
          />
          <div className={styles.foot}>
            <button type="button" disabled={busy || (target.math && !!preview.error)} onClick={save}>Save</button>
            <button type="button" disabled={busy} onClick={() => { setMessage(""); close(); }}>Cancel</button>
            {!target.field && target.host.tagName !== "TH" && (
              <button type="button" disabled={busy} onClick={() => remove("block")}>{target.host.tagName === "TD" ? "Delete row" : "Delete"}</button>
            )}
            {/^T[DH]$/.test(target.host.tagName) && <button type="button" disabled={busy} onClick={() => remove("table")}>Delete table</button>}
            {message || (target.math && preview.error) ? <span role="alert">{message || preview.error}</span> : <span>⌘ Enter saves, Esc cancels</span>}
          </div>
        </>,
        target.host,
      )}
    </>
  );
}
