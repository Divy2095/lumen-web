import Content, { headings } from "../../content/docs/errors.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Error handling | Lumen documentation" }, { name: "description", content: "Use the HTTP status and error code to decide whether to fix the request or check the asset." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
