import path from "node:path";
import createMDX from "@next/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import rehypePrettyCode from "rehype-pretty-code";
import remarkEditSource from "./lib/mdx/remark-edit-source.mjs";
import remarkColocatedAssets from "./lib/mdx/remark-colocated-assets.mjs";
import rehypeSectionNumbers from "./lib/mdx/rehype-section-numbers.mjs";
import { blogTheme } from "./lib/mdx/shiki-theme.mjs";

// In-page text editing, on only for `npm run dev` (never in builds). See DECISIONS.md.
const editor = process.env.NODE_ENV === "development" && process.env.BLOG_EDITOR === "1";

const withMDX = createMDX({
  extension: /\.mdx$/,
  options: {
    remarkPlugins: [remarkFrontmatter, remarkMdxFrontmatter, remarkGfm, remarkMath, remarkColocatedAssets, ...(editor ? [remarkEditSource] : [])],
    rehypePlugins: [
      rehypeSlug,
      rehypeSectionNumbers,
      rehypeKatex,
      [rehypePrettyCode, { theme: blogTheme, keepBackground: false }],
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // .md is deliberately excluded so notes.md / outline.md can never become pages.
  // *.dev.ts files are routes only while the editor is on.
  pageExtensions: ["ts", "tsx", "mdx", ...(editor ? ["dev.ts"] : [])],
  devIndicators: false,
  webpack(config, { isServer, dir, config: nextConfig }) {
    // The server build writes somewhere under distDir; point its media at distDir/static too.
    const distDir = path.join(dir, nextConfig.distDir);
    config.module.rules.push(
      // Notebooks are parsed at build time and rendered by <NotebookCell> / <Notebook>.
      { test: /\.ipynb$/, type: "json" },
      // Python files are passed as text to <RunPython>, which runs them in the browser.
      { test: /\.py$/, type: "asset/source" },
      // Manim renders and other video: emitted to .next/static so both builds share one URL.
      {
        test: /\.(webm|mp4)$/,
        type: "asset/resource",
        generator: {
          filename: "static/media/[name].[hash][ext]",
          publicPath: "/_next/",
          outputPath: isServer ? `${path.relative(config.output.path, distDir)}/` : "",
        },
      },
    );
    return config;
  },
};

export default withMDX(nextConfig);
