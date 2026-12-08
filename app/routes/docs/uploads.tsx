import Content, { headings } from "../../content/docs/uploads.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Streaming MP4 uploads | Lumen documentation" }, { name: "description", content: "Send the MP4 file as the request body with the same byte count you registered." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
