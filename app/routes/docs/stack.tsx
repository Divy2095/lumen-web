import Content, { headings } from "../../content/docs/stack.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Technology stack | Lumen documentation" }, { name: "description", content: "Fastify accepts uploads, PostgreSQL tracks the work, and BullMQ delivers jobs to media workers." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
