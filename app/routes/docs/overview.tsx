import Content, { headings } from "../../content/docs/overview.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Overview | Lumen documentation" }, { name: "description", content: "Use Lumen to process MP4 uploads, generate thumbnails, and create smaller renditions." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
