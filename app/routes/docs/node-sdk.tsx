import Content, { headings } from "../../content/docs/node-sdk.mdx";
import { documentationComponents } from "../../docs-components";

export const handle = { headings };
export function meta() {
  return [
    { title: "Node.js SDK reference | Lumen documentation" },
    { name: "description", content: "Reference for the Lumen Node.js client, streaming methods, output polling, and error recovery." },
  ];
}
export default function Document() {
  return <article data-pagefind-body><Content components={documentationComponents} /></article>;
}
