import { reactRouter } from "@react-router/dev/vite";
import mdx from "@mdx-js/rollup";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import { defineConfig } from "vite";
import { basePath } from "./site.config.ts";
import tailwindcss from "@tailwindcss/vite";
import { remarkDocumentHeadings } from "./scripts/document-headings.ts";
import { devSearch } from "./scripts/dev-search.ts";

const highlighting = {
  themes: { light: "github-light", dark: "github-dark" },
  colorReplacements: { "github-light": { "#e36209": "#b34900" } },
  langs: ["typescript", "javascript", "python", "bash", "json"],
  transformers: [{ pre(node) { node.properties["data-language"] = this.options.lang; } }],
} satisfies RehypeShikiOptions;

export default defineConfig({
  base: basePath,
  plugins: [
    devSearch(),
    tailwindcss(),
    { enforce: "pre", ...mdx({ remarkPlugins: [remarkDocumentHeadings], rehypePlugins: [[rehypeShiki, highlighting]] }) },
    reactRouter(),
  ],
});
