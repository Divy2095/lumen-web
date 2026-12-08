import Content, { headings } from "../../content/docs/troubleshooting.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Troubleshooting | Lumen documentation" }, { name: "description", content: "Use the symptom to decide which process or request to check first." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
