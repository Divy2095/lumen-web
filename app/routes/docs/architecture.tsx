import Content, { headings } from "../../content/docs/architecture.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "System architecture | Lumen documentation" }, { name: "description", content: "The API stores the upload, PostgreSQL records the work, and background workers process the file." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
