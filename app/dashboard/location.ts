import { basePath } from "../../site.config";

const projectIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validProjectId(value: unknown): value is string {
  return typeof value === "string" && projectIdPattern.test(value);
}

export function workspaceLink(page: "dashboard" | "playground", project?: string | null, settings = false) {
  const query = new URLSearchParams();
  if (validProjectId(project)) query.set("project", project.toLowerCase());
  if (settings && page === "dashboard") query.set("view", "settings");
  return `/${page}/${query.size ? `?${query}` : ""}`;
}

export function authLink(mode: "sign-in" | "sign-up", next: string) {
  return `/${mode}/?${new URLSearchParams({ next })}`;
}

export function authDestination(search: string): string {
  const next = new URLSearchParams(search).get("next");
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/dashboard/";
  const parsed = new URL(next, "https://lumen.invalid");
  if (parsed.pathname === "/" && parsed.hash === "#playground") return "/#playground";
  if (parsed.pathname !== "/dashboard/" && parsed.pathname !== "/playground/") return "/dashboard/";
  return workspaceLink(parsed.pathname === "/dashboard/" ? "dashboard" : "playground",
    parsed.searchParams.get("project"), parsed.searchParams.get("view") === "settings");
}

export function absoluteWorkspacePath(path: string) {
  return `${basePath}${path.slice(1)}`;
}
