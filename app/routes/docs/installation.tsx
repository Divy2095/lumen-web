import Content, { headings } from "../../content/docs/installation.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Node.js quickstart | Lumen documentation" }, { name: "description", content: "Register, upload, and process your first MP4 with the Lumen Node.js SDK." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
