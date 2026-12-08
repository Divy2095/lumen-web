import Content, { headings } from "../../content/docs/metadata.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Metadata extraction | Lumen documentation" }, { name: "description", content: "The worker uses FFprobe to read the uploaded video and saves the results in PostgreSQL." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
