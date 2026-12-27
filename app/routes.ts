import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";
import { allDocuments } from "../site.config";

export default [
  index("routes/home.tsx"),
  route("auth-poc", "routes/auth-poc.tsx"),
  route("sign-in", "routes/sign-in.tsx"),
  route("sign-up", "routes/sign-up.tsx"),
  route("dashboard", "routes/dashboard.tsx"),
  route("playground", "routes/playground.tsx"),
  layout("layouts/docs.tsx", allDocuments.map(doc => route(doc.path, doc.file))),
] satisfies RouteConfig;
