import Content, { headings } from "../../content/docs/credentials.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Create a project and API key | Lumen documentation" }, { name: "description", content: "Use the backend operator CLI to create a project and issue its first API key." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
