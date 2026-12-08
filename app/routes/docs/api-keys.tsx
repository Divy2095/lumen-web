import Content, { headings } from "../../content/docs/api-keys.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "API-key authentication | Lumen documentation" }, { name: "description", content: "Use a project API key from your server to register media and retrieve assets or outputs." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
