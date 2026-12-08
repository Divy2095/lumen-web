import Content, { headings } from "../../content/docs/register-media.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "POST media | Lumen documentation" }, { name: "description", content: "POST /v1/media creates an asset and returns a single-use token and URL for uploading its MP4." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
