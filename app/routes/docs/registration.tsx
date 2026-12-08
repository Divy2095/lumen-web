import Content, { headings } from "../../content/docs/registration.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Media registration | Lumen documentation" }, { name: "description", content: "Register the file to get its asset ID, upload URL, and upload token." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
