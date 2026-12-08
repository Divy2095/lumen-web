import Content, { headings } from "../../content/docs/get-media.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "GET media | Lumen documentation" }, { name: "description", content: "GET /v1/media/:id returns ingestion status and any thumbnail or rendition information." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
