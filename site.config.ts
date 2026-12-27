// Shared by the router, build, static preview and compatibility tests.
export const basePath = "/lumen-web/";
export const githubUrl = "https://github.com/Divy2095/Lumen";
export { allDocuments, documents, backendRevision } from "./app/content/manifest.ts";
export const docsPath = "/docs/";
export const utilityPaths = ["auth-poc", "sign-in", "sign-up", "dashboard", "playground"] as const;
