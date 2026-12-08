import Content, { headings } from "../../content/docs/overview.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Overview | Lumen documentation" }, { name: "description", content: "Lumen is a video-processing API you run alongside your application." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
