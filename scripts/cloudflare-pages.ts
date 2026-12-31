import assert from "node:assert/strict";
import { access, cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { allDocuments, basePath, documents, utilityPaths } from "../site.config.ts";

export const defaultSourceDir = "build/client";
export const defaultOutputDir = "dist/cloudflare-pages";
export const rootRedirectRule = `/ ${basePath} 302`;

const mountSegment = basePath.replace(/^\/|\/$/g, "");
const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4",
  ".webp": "image/webp",
};

function expectedSiteRelativeFiles(): string[] {
  const htmlRoutes = ["", ...utilityPaths, ...allDocuments.map(doc => doc.path)];
  return [
    ...htmlRoutes.map(route => (route ? join(route, "index.html") : "index.html")),
    "404.html",
    join("pagefind", "pagefind.js"),
    join("pagefind", "pagefind-entry.json"),
  ];
}

async function assertRequiredSiteFiles(siteDir: string): Promise<void> {
  assert(
    mountSegment.length > 0 && !mountSegment.includes("/"),
    `Expected single-segment basePath, received ${basePath}`,
  );
  for (const relativePath of expectedSiteRelativeFiles()) {
    await access(join(siteDir, relativePath));
  }
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

/**
 * Assemble a Cloudflare Pages Direct Upload directory with `build/client` mounted
 * under `/lumen-web/`, a top-level temporary `_redirects` rule from `/` to `/lumen-web/`,
 * and a top-level `404.html` so SPA fallback is disabled.
 */
export async function assembleCloudflarePagesArtifact(
  sourceDir = defaultSourceDir,
  outputDir = defaultOutputDir,
): Promise<void> {
  await assertRequiredSiteFiles(sourceDir);
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  await cp(sourceDir, join(outputDir, mountSegment), { recursive: true });
  await writeFile(join(outputDir, "_redirects"), `${rootRedirectRule}\n`, "utf8");
  await cp(join(sourceDir, "404.html"), join(outputDir, "404.html"));
}

async function findNearest404(rootDir: string, startDir: string): Promise<Buffer> {
  let current = startDir;
  while (true) {
    const candidate = join(current, "404.html");
    if (await pathExists(candidate)) return readFile(candidate);
    if (current === rootDir) break;
    const parent = dirname(current);
    if (parent === current || !parent.startsWith(rootDir)) break;
    current = parent;
  }
  return readFile(join(rootDir, "404.html"));
}

async function serveArtifactRequest(
  rootDir: string,
  redirects: Map<string, { location: string; status: number }>,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://127.0.0.1").pathname);
  const redirect = redirects.get(pathname);
  if (redirect) {
    response.writeHead(redirect.status, { Location: redirect.location });
    response.end();
    return;
  }

  let candidate = resolve(rootDir, pathname.replace(/^\/+/, ""));
  if (candidate !== rootDir && !candidate.startsWith(rootDir + sep)) {
    const body = await findNearest404(rootDir, rootDir);
    response.writeHead(404, { "Content-Type": mimeTypes[".html"] });
    response.end(body);
    return;
  }

  try {
    const info = await stat(candidate);
    if (info.isDirectory()) {
      candidate = join(candidate, "index.html");
    }
    const body = await readFile(candidate);
    response.writeHead(200, { "Content-Type": mimeTypes[extname(candidate)] ?? "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      const start = candidate.startsWith(rootDir + sep) ? dirname(candidate) : rootDir;
      const body = await findNearest404(rootDir, await pathExists(start) ? start : rootDir);
      response.writeHead(404, { "Content-Type": mimeTypes[".html"] });
      response.end(body);
      return;
    }
    response.writeHead(500);
    response.end("Artifact verification server failed");
  }
}

function parseRedirects(raw: string): Map<string, { location: string; status: number }> {
  const rules = new Map<string, { location: string; status: number }>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [source, location, codeText = "302"] = trimmed.split(/\s+/);
    rules.set(source, { location, status: Number(codeText) });
  }
  return rules;
}

/**
 * Verify the assembled Cloudflare Pages artifact layout, Pagefind/asset paths,
 * and live HTTP behavior (302 root redirect, nested static routes, real 404s).
 */
export async function verifyCloudflarePagesArtifact(outputDir = defaultOutputDir): Promise<void> {
  const rootDir = resolve(outputDir);
  const mountedDir = join(rootDir, mountSegment);

  assert.equal(await pathExists(join(rootDir, "index.html")), false, "Top-level index.html must not exist");
  assert.equal(await pathExists(join(rootDir, "functions")), false, "Pages Functions directory must not exist");

  const redirectsRaw = await readFile(join(rootDir, "_redirects"), "utf8");
  const redirectLines = redirectsRaw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  assert.deepEqual(redirectLines, [rootRedirectRule], "Unexpected _redirects content");

  const root404 = await readFile(join(rootDir, "404.html"), "utf8");
  assert(root404.includes("<title>Page not found | Lumen</title>"), "Top-level 404.html missing title");
  assert(root404.includes(`href="${basePath}"`), "Top-level 404.html missing basePath link");

  await assertRequiredSiteFiles(mountedDir);

  const pagefindEntry = JSON.parse(await readFile(join(mountedDir, "pagefind", "pagefind-entry.json"), "utf8")) as {
    languages?: { en?: { page_count?: number } };
  };
  assert.equal(pagefindEntry.languages?.en?.page_count, documents.length, "Pagefind page count mismatch");

  const homeHtml = await readFile(join(mountedDir, "index.html"), "utf8");
  const assetRefs = [...homeHtml.matchAll(/(?:href|src)="(\/lumen-web\/assets\/[^"]+)"/g)].map(match => match[1]);
  assert(assetRefs.length > 0, "Expected asset references in mounted home HTML");
  for (const ref of assetRefs) {
    await access(join(mountedDir, ref.slice(basePath.length)));
  }

  const redirects = parseRedirects(redirectsRaw);
  const server = createServer((req, res) => {
    void serveArtifactRequest(rootDir, redirects, req, res);
  });

  await new Promise<void>(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;

  try {
    const rootResponse = await fetch(`${origin}/`, { redirect: "manual" });
    assert.equal(rootResponse.status, 302, "Root path must return temporary 302 redirect");
    assert.equal(rootResponse.headers.get("location"), basePath, "Root redirect target must be /lumen-web/");

    const expectedOkChecks: Array<{ path: string; needle: string }> = [
      { path: basePath, needle: `${basePath}assets/` },
      ...documents.map(doc => ({ path: `${basePath}${doc.path}/`, needle: doc.title })),
      ...utilityPaths.map(path => ({ path: `${basePath}${path}/`, needle: "<main" })),
      { path: `${basePath}pagefind/pagefind.js`, needle: "pagefind" },
      { path: `${basePath}pagefind/pagefind-entry.json`, needle: `"page_count":${documents.length}` },
    ];

    for (const check of expectedOkChecks) {
      const response = await fetch(`${origin}${check.path}`);
      assert.equal(response.status, 200, `Expected 200 for ${check.path}`);
      const body = await response.text();
      assert(body.includes(check.needle), `Missing expected content in ${check.path}`);
    }

    for (const missingPath of ["/missing-top-level", `${basePath}docs/missing-route/`]) {
      const response = await fetch(`${origin}${missingPath}`);
      assert.equal(response.status, 404, `Expected real 404 for ${missingPath}`);
      const body = await response.text();
      assert(body.includes("<title>Page not found | Lumen</title>"), `Missing 404 page body for ${missingPath}`);
    }

    const missingAsset = await fetch(`${origin}${basePath}assets/missing-asset.js`);
    assert.equal(missingAsset.status, 404, "Missing asset must return 404");
  } finally {
    await new Promise<void>((resolveClose, rejectClose) => {
      server.close(err => (err ? rejectClose(err) : resolveClose()));
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const command = process.argv[2] ?? "assemble";
  const sourceDir = process.argv[3] ?? defaultSourceDir;
  const outputDir = process.argv[4] ?? defaultOutputDir;
  if (command === "assemble") {
    await assembleCloudflarePagesArtifact(sourceDir, outputDir);
    console.log(`Cloudflare Pages artifact ready at ${outputDir} (mounted at ${basePath})`);
  } else if (command === "verify") {
    await verifyCloudflarePagesArtifact(outputDir);
    console.log(`Verified Cloudflare Pages artifact at ${outputDir}`);
  } else {
    throw new Error(`Unknown command "${command}". Expected "assemble" or "verify".`);
  }
}
