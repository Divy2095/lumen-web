import Content, { headings } from "../../content/docs/get-rendition.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "GET media rendition | Lumen documentation" }, { name: "description", content: "GET /v1/media/:id/renditions/:profile downloads a completed MP4 rendition." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
