# Decisions

Why the blog is built the way it is. The original spec, mockups and mascot model were removed once the site had moved past them. They are in git history (last present in `180a0cd`).

## Stack
- **Content layer: `@next/mdx`.** Each post's `index.mdx` is imported directly by `app/[slug]/page.tsx`, so colocated `.tsx` figures, notebooks and media go through the normal bundler with no extra build step. `lib/posts.ts` reads frontmatter with `gray-matter` for listings. It reads only `index.mdx`, so `notes.md` and `outline.md` never reach the site (a sentinel string in those files is grepped for in `.next` to check this).
- **Webpack, not Turbopack** (`next dev/build --webpack`). Turbopack only accepts MDX plugins as serializable strings; we use a local rehype plugin and a Shiki theme object.
- **No Tailwind.** Plain CSS variables in `app/globals.css`, CSS modules for page components, and global `app/prose.css` for MDX output.
- **npm**, since pnpm isn't installed.

## Design
- **KaTeX is pinned to the version `rehype-katex` uses** (currently 0.16.47). The CSS and the generated HTML must come from the same release, or superscripts and fractions render at the wrong sizes. Bump both together.
- **No webfonts** for text. KaTeX ships its own math fonts, which are needed to render math at all. They only affect equations (CLS measured 0).
- **Minor chart tones** are tokens: `--chart-grid #EFEBE4`, `--chart-ref #A8A194`, `--chart-axis #D6D0C4`, `--dot #C9C2B5`.
- **Links inside paragraphs** get a faint underline so they don't rely on color alone (WCAG 1.4.1).

## Implementation details
- **Section numbers** come from `lib/mdx/rehype-section-numbers.mjs`, which stamps `data-num` on each h2. The TOC is derived from the same `## ` lines with `github-slugger`, which matches `rehype-slug`'s ids.
- **Footnotes after ∎:** the article is a flex column. GFM's footnotes section gets `order: 2` and the end-of-post block `order: 1`, so footnotes render after ∎ without post-processing the MDX output.
- **Numbered equations:** wrap `$$…$$` in `<Eq n={1}>`.
- **WideFigure** only breaks out above 960px. It extends right into the unused gutter, up to 960px wide, because the TOC occupies the left side.
- **Category filter** reads `?category=` after hydration and writes it back with `history.replaceState`, which keeps the home page fully static.
- **Drafts in dev:** all statuses show with a small status label. Production builds include only `status: published`, so a build with only drafts has an empty home page.

## Rich content
- **Colocated assets:** `lib/mdx/remark-colocated-assets.mjs` rewrites `src="./…"` and `poster="./…"` on MDX components into bundler imports and adds `srcName` (the file name, used in notebook headers). Webpack rules in `next.config.mjs` load `.ipynb` as JSON and emit `.webm`/`.mp4` to `.next/static/media`, from both the server and client builds.
- **Notebooks** are rendered by `lib/notebook.ts` at build time and never executed. Output priority per cell: Plotly JSON → png/jpeg/svg → HTML containing a `<table>` (sanitized with `sanitize-html`) → `text/plain`. Streams render as `<pre>` and errors as a collapsed `<details>`. Code uses the same Shiki theme as MDX (`lib/highlight.ts`).
- **`<NotebookCell cell={n}>`:** `n` is the number shown as "In [n]" (its execution count). It falls back to the n-th code cell for unexecuted notebooks. Children replace the stored outputs, so a cell can show its code with an interactive figure underneath.
- **Plotly:** the notebook's own template is dropped and replaced with token colors (no blue). `plotly.js-basic-dist-min` loads only when a chart nears the viewport, and the chart's height is reserved so loading causes no layout shift. A notebook only produces Plotly JSON when its renderer includes `plotly_mimetype` (the JupyterLab default; set `pio.renderers.default = "plotly_mimetype"` when executing headless).
- **Notebook posts** are an `index.mdx` containing only `<Notebook src="./x.ipynb" />`. The TOC and section numbers come from the notebook's markdown `## ` headings, so don't add MDX h2s around it.
- **Thumbnails** must be named `thumbnail.<png|jpg|jpeg|webp|avif|gif>` in the post folder. They load through a webpack context limited to those names (so `notes.md` is never pulled in) and render with `next/image`.
- **Video** starts playback from JS after checking `prefers-reduced-motion`, rather than using the `autoplay` attribute, so reduced-motion readers never see it play before hydration. The poster's size sets the aspect ratio. For Manim scenes, use `config.background_color = "#F7F6F2"`, `--text` (#1F1D1A) for strokes and `--accent` (#2F6B4F) for highlights.
- **The sample and fixture posts were removed** once real writing started. They are in git history (last present in `7627a29`) if you need a component example: `ab-test-sample-size` (interactive figure, math, footnotes) and `notebook-demo` (every notebook output type, Video).

## Pages and tools
- **Widths:** the home container is 1280px (`--container-wide`) with a post list column up to 840px. Post pages use a 1120px container and a 700px reading column.
- **No Previous / All posts cards** at the end of a post. A post ends with ∎, the thanks line, then footnotes.
- **No comments section**. Readers can use the mail link at the end of a post.
- **The Next.js dev indicator is off** (`devIndicators: false`). It only ever showed in `npm run dev`.
- **Site images live in `content/assets/`** (next to `content/site.ts`) and are imported there, so `next/image` resizes them and serves modern formats. Full-size originals sit in `content/assets/originals/`, which is gitignored: the iPhone original had GPS coordinates, and the web versions are re-encoded with no metadata.
- **No mascot and no cover photo**. Both were built, then removed, along with the `three` dependency. The home cover band uses the graph-paper grid, like post pages.
- **The avatar** is a 384px square crop of the portrait, shown at 96px. It uses `alt=""` because the name is printed right below it.
- **`<RunPython src="./x.py" />` runs code in the browser** with Pyodide, for examples readers should try. Notebooks are still only rendered. Pyodide loads from the jsDelivr CDN (pinned version) and only after the reader presses Run.
- **In-page text editor (development only).** `npm run dev` adds an "Edit text" button to posts. Clicking a block (text, figure, formula or code) edits its markdown or deletes it, and saves to `index.mdx`. Formulas open as LaTeX with a live preview. It needs `BLOG_EDITOR=1`, and production builds contain none of it (`*.dev.ts` routes and the `components/dev/` import are dropped). Because MDX can run code, `npm run dev` only accepts connections from this computer. `npm run dev:lan` opens the site to other devices, without the editor.
- **Link preview images** are generated at build time by the `opengraph-image.tsx` files, from each post's title, subtitle and thumbnail (`lib/share-image.tsx`). They use Newsreader (OFL, in `content/assets/fonts/`), because the site's own serif is a system font that can't be bundled. `site.url` must match the live address.
