import Content, { headings } from "../../content/docs/roadmap.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Roadmap | Lumen documentation" }, { name: "description", content: "Planned work includes signed webhook delivery, byte-range downloads, and resumable uploads." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
