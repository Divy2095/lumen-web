import Content, { headings } from "../../content/docs/contributing.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Troubleshooting requests | Lumen documentation" }, { name: "description", content: "Collect the details needed to diagnose a failed upload or processing request." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
