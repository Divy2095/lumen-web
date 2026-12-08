import { Pipeline } from "../../docs/processing-pipeline";
import Content, { headings } from "../../content/docs/processing.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Processing lifecycle | Lumen documentation" }, { name: "description", content: "An asset can be ready while its thumbnail or renditions are still processing." }]; }
export default function Document() { return <article data-pagefind-body><Content components={{...documentationComponents, Pipeline}} /></article>; }
