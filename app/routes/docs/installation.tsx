import Content, { headings } from "../../content/docs/installation.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Installation and configuration | Lumen documentation" }, { name: "description", content: "Install Lumen’s backend dependencies and configure your local environment." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
