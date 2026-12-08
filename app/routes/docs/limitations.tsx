import Content, { headings } from "../../content/docs/limitations.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Known limitations | Lumen documentation" }, { name: "description", content: "Lumen stores files locally and requires authenticated requests to retrieve outputs." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
