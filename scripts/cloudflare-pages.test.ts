import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assembleCloudflarePagesArtifact,
  rootRedirectRule,
  verifyCloudflarePagesArtifact,
} from "./cloudflare-pages.ts";
import { allDocuments, basePath, documents, utilityPaths } from "../site.config.ts";

async function createMinimalNormalizedClient(clientDir: string): Promise<void> {
  for (const route of ["", ...utilityPaths, ...allDocuments.map(doc => doc.path)]) {
    const dir = route ? join(clientDir, route) : clientDir;
    await mkdir(dir, { recursive: true });
    const title = allDocuments.find(doc => doc.path === route)?.title ?? "Lumen";
    await writeFile(
      join(dir, "index.html"),
      `<!doctype html><html><head><link rel="stylesheet" href="${basePath}assets/site.css"></head><body><main data-pagefind-body><h1>${title}</h1></main></body></html>`,
      "utf8",
    );
  }
  await mkdir(join(clientDir, "assets"), { recursive: true });
  await writeFile(join(clientDir, "assets", "site.css"), "body{}", "utf8");
  await mkdir(join(clientDir, "pagefind"), { recursive: true });
  await writeFile(join(clientDir, "pagefind", "pagefind.js"), "export const pagefind = true;", "utf8");
  await writeFile(
    join(clientDir, "pagefind", "pagefind-entry.json"),
    JSON.stringify({ languages: { en: { page_count: documents.length } } }),
    "utf8",
  );
  await writeFile(
    join(clientDir, "404.html"),
    `<!doctype html><html><head><title>Page not found | Lumen</title></head><body><a href="${basePath}">Return home</a></body></html>`,
    "utf8",
  );
}

test("assembleCloudflarePagesArtifact mounts build/client under /lumen-web/ with _redirects and real 404", async () => {
  const temp = await mkdtemp(join(tmpdir(), "lumen-cf-pages-"));
  const source = join(temp, "client");
  const output = join(temp, "site");
  try {
    await createMinimalNormalizedClient(source);
    await assembleCloudflarePagesArtifact(source, output);

    const topEntries = (await readdir(output)).sort();
    assert.deepEqual(topEntries, ["404.html", "_redirects", "lumen-web"]);
    assert.equal((await readFile(join(output, "_redirects"), "utf8")).trim(), rootRedirectRule);
    await verifyCloudflarePagesArtifact(output);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test("assembleCloudflarePagesArtifact fails before replacing output if normalized build is incomplete", async () => {
  const temp = await mkdtemp(join(tmpdir(), "lumen-cf-pages-missing-"));
  const source = join(temp, "client");
  const output = join(temp, "site");
  try {
    await mkdir(source, { recursive: true });
    await mkdir(output, { recursive: true });
    await writeFile(join(output, "keep.txt"), "unchanged", "utf8");

    await assert.rejects(assembleCloudflarePagesArtifact(source, output), { code: "ENOENT" });
    assert.equal(await readFile(join(output, "keep.txt"), "utf8"), "unchanged");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
