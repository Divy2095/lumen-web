import Content, { headings } from "../../content/docs/status.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Playground setup | Lumen documentation" }, { name: "description", content: "Connect the playground to your Lumen API and sign in to process an MP4." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
