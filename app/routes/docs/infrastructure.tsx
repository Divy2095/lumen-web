import Content, { headings } from "../../content/docs/infrastructure.mdx";
import { documentationComponents } from "../../docs-components";
export const handle = { headings };
export function meta() { return [{ title: "Infrastructure and migrations | Lumen documentation" }, { name: "description", content: "Start PostgreSQL and Redis, then apply the migrations to your local database." }]; }
export default function Document() { return <article data-pagefind-body><Content components={documentationComponents} /></article>; }
