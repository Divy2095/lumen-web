import Content, { headings } from "../../content/docs/status.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Development status | Lumen documentation" }, { name: "description", content: "The current backend supports local MP4 uploads, metadata extraction, thumbnails, and MP4 renditions." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
