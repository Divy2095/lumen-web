import Content, { headings } from "../../content/docs/contributing.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Contributing | Lumen documentation" }, { name: "description", content: "Include the affected revision and enough detail for another developer to reproduce the issue." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
