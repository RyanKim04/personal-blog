# Decisions

Choices the spec left open, and places where the spec and the mockups disagree (the spec wins).

## Stack
- **Content layer: `@next/mdx`.** Each post's `index.mdx` is imported directly by `app/[slug]/page.tsx`, so colocated `.tsx` figures, notebooks and media go through the normal bundler with no extra build step. `lib/posts.ts` reads frontmatter with `gray-matter` for listings. It reads only `index.mdx`, so `notes.md` and `outline.md` never reach the site (a sentinel string in those files is grepped for in `.next` to check this).
- **Webpack, not Turbopack** (`next dev/build --webpack`). Turbopack only accepts MDX plugins as serializable strings; we use a local rehype plugin and a Shiki theme object.
- **No Tailwind.** Plain CSS variables in `app/globals.css`, CSS modules for page components, and global `app/prose.css` for MDX output.
- **npm**, since pnpm isn't installed.

## Spec vs. mockup
- **KaTeX is pinned to the version `rehype-katex` uses** (currently 0.16.47). The CSS and the generated HTML must come from the same release, or superscripts and fractions render at the wrong sizes. Bump both together.
- **Webfonts:** the post mockup loads STIX Two Text for math. The spec says no webfonts, so it's dropped. KaTeX ships its own math fonts, which are needed to render math at all. They only affect equations (CLS measured 0).
- **TOC inactive color** uses `--text-2` (the mockup's value). The spec states `--text-3` only for the category bar.
- **Minor chart tones** from the mockup are added as tokens: `--chart-grid #EFEBE4`, `--chart-ref #A8A194`, `--chart-axis #D6D0C4`, `--dot #C9C2B5`.
- **Power-curve area fill** (Phase 2) keeps the mockup's soft gradient: it encodes the data rather than decorating.
- **Home post titles are `h2`** (the mockup uses `h3`) so heading order passes accessibility checks.
- **Links inside paragraphs** get a faint underline so they don't rely on color alone (WCAG 1.4.1).

## Implementation details
- **Section numbers** come from `lib/mdx/rehype-section-numbers.mjs`, which stamps `data-num` on each h2. The TOC is derived from the same `## ` lines with `github-slugger`, which matches `rehype-slug`'s ids.
- **Footnotes after ∎:** the article is a flex column. GFM's footnotes section gets `order: 2` and the end-of-post block `order: 1`, so footnotes render after ∎ without post-processing the MDX output.
- **Numbered equations:** wrap `$$…$$` in `<Eq n={1}>`.
- **WideFigure** only breaks out above 960px. It extends right into the unused gutter, up to 960px wide, because the TOC occupies the left side.
- **Category filter** reads `?category=` after hydration and writes it back with `history.replaceState`, which keeps the home page fully static.
- **Prev card** links to the next-older post. It is hidden on the oldest post.
- **Drafts in dev:** all statuses show with a small status label. Production builds include only `status: published`, so a build with only drafts has an empty home page.

## Phase 2: rich content
- **Colocated assets:** `lib/mdx/remark-colocated-assets.mjs` rewrites `src="./…"` and `poster="./…"` on MDX components into bundler imports and adds `srcName` (the file name, used in notebook headers). Webpack rules in `next.config.mjs` load `.ipynb` as JSON and emit `.webm`/`.mp4` to `.next/static/media`, from both the server and client builds.
- **Notebooks** are rendered by `lib/notebook.ts` at build time and never executed. Output priority per cell: Plotly JSON → png/jpeg/svg → HTML containing a `<table>` (sanitized with `sanitize-html`) → `text/plain`. Streams render as `<pre>` and errors as a collapsed `<details>`. Code uses the same Shiki theme as MDX (`lib/highlight.ts`).
- **`<NotebookCell cell={n}>`:** `n` is the number shown as "In [n]" (its execution count). It falls back to the n-th code cell for unexecuted notebooks. Children replace the stored outputs, which is how the sample post shows its code with the interactive `PowerCurve` underneath, as in the mockup.
- **Plotly:** the notebook's own template is dropped and replaced with token colors (no blue). `plotly.js-basic-dist-min` loads only when a chart nears the viewport, and the chart's height is reserved so loading causes no layout shift. A notebook only produces Plotly JSON when its renderer includes `plotly_mimetype` (the JupyterLab default; set `pio.renderers.default = "plotly_mimetype"` when executing headless).
- **Notebook posts** are an `index.mdx` containing only `<Notebook src="./x.ipynb" />`. The TOC and section numbers come from the notebook's markdown `## ` headings, so don't add MDX h2s around it.
- **Thumbnails** must be named `thumbnail.<png|jpg|jpeg|webp|avif|gif>` in the post folder. They load through a webpack context limited to those names (so `notes.md` is never pulled in) and render with `next/image`.
- **Video** starts playback from JS after checking `prefers-reduced-motion`, rather than using the `autoplay` attribute, so reduced-motion readers never see it play before hydration. The poster's size sets the aspect ratio. Manim isn't installed here, so the fixture clip in `notebook-demo/media/` is a matplotlib render. For real Manim scenes, use `config.background_color = "#F7F6F2"`, `--text` (#1F1D1A) for strokes and `--accent` (#2F6B4F) for highlights.
- **Fixture post `content/posts/notebook-demo/`** (draft) exercises every notebook output type and the Video component. Delete it whenever you like.

## Phase 3: mascot
- **Port:** `components/mascot/frog.ts` is `design/mascot.js` with the geometry, materials and poses unchanged. It's named `frog.ts` because `mascot.ts` next to `Mascot.tsx` collides on macOS's case-insensitive file system.
- **three r186 vs. the r149 the model was tuned on:** color management is turned off, output is linear, and light intensities are multiplied by π, which reproduces r149's legacy lighting. A side-by-side render of r149 and r186 matched.
- **Render loop:** draws step at about 12 fps. The `requestAnimationFrame` loop fully stops while the canvas is offscreen (IntersectionObserver) or the tab is hidden, instead of idling. Measured: 0 rAF calls per second offscreen. Under reduced motion it draws a single frame.
- **Loading:** the canvas and button are in the server HTML at 224×224, so there's no layout shift. three.js loads after the `load` event plus `requestIdleCallback`, and evaluating three.js, building the scene and drawing the first frame (shader compile) run as separate tasks. The LCP element is text (measured LCP 1.9 s, CLS 0).
- **Long-task caveat:** with software WebGL (headless Chrome's SwiftShader) the first draw is one ~1.7 s task at 4× CPU throttle. With a hardware GPU (Apple M4/Metal) there are no frog long tasks even at 4× throttle. If low-end devices matter, `failIfMajorPerformanceCaveat: true` on the renderer would skip the frog on software-only WebGL.

## Changes requested after review
- **Home page is wider than the spec:** the container is 1280px (`--container-wide`) and the post list column goes up to 840px (the spec says 1120 and 700). Post pages keep the spec's 1120 container and 700px reading column.
- **No Previous / All posts cards** at the end of a post (spec §5.4). A post ends with ∎, the thanks line, footnotes, then comments.
- **The Next.js dev indicator is off** (`devIndicators: false`). It only ever showed in `npm run dev`.
- **Site images live in `content/assets/`** (next to `content/site.ts`) and are imported there, so `next/image` resizes them and serves modern formats. Full-size originals sit in `content/assets/originals/`, which is gitignored: the iPhone original had GPS coordinates, and the web versions are re-encoded with no metadata.
- **The home cover band uses a photo** (`site.cover`) instead of the graph-paper grid. It fades into the page with the same mask and is preloaded as the likely LCP image. Post pages keep the grid. The photo has blue sky, which breaks the spec's "no blue anywhere" rule; that was your explicit choice.
- **The avatar** is a 384px square crop of the portrait, shown at 96px. It uses `alt=""` because the name is printed right below it.
