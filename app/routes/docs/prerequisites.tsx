import Content, { headings } from "../../content/docs/prerequisites.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Prerequisites | Lumen documentation" }, { name: "description", content: "Install the tools you need to run Lumen and upload a test video locally." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
