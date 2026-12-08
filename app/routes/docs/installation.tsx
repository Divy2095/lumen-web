import Content, { headings } from "../../content/docs/installation.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Installation and configuration | Lumen documentation" }, { name: "description", content: "Clone the backend, install its locked dependencies, and configure it for local development." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
