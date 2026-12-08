import Content, { headings } from "../../content/docs/concepts.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Core concepts | Lumen documentation" }, { name: "description", content: "A project owns your assets and keys. Each asset has an upload state and separate processing results." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
