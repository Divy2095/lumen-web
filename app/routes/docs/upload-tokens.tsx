import Content, { headings } from "../../content/docs/upload-tokens.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Upload-token authentication | Lumen documentation" }, { name: "description", content: "An upload token authorizes one upload for the asset that issued it." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
