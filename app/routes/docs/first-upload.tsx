import Content, { headings } from "../../content/docs/first-upload.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "First registration and upload | Lumen documentation" }, { name: "description", content: "Upload an MP4 to your local API and save the generated JPEG thumbnail." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
