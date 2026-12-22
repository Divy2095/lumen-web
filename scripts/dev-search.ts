import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createIndex } from "pagefind";
import type { Plugin } from "vite";
import { basePath, documents } from "../site.config.ts";

const bundlePath = `${basePath}pagefind/`;

async function indexDocumentation(directory: string) {
  const { index, errors } = await createIndex();
  if (!index) throw new Error(errors.join("\n"));

  try {
    for (const doc of documents) {
      const source = await readFile(join(directory, `${doc.slug}.mdx`), "utf8");
      const { errors } = await index.addCustomRecord({
        url: `/${doc.path}/`,
        content: `${doc.title}\n${source}`,
        language: "en",
        meta: { title: doc.title },
      });
      if (errors.length) throw new Error(errors.join("\n"));
    }
    const { files, errors } = await index.getFiles();
    if (!files || errors.length) throw new Error(errors.join("\n"));
    return new Map(files.map(file => [file.path, file.content]));
  } finally {
    await index.deleteIndex();
  }
}

export function devSearch(): Plugin {
  return {
    name: "lumen-dev-search",
    apply: "serve",
    configureServer(server) {
      const directory = join(server.config.root, "app", "content", "docs");
      const fragments = new Map<string, Uint8Array>();
      let bundle: ReturnType<typeof indexDocumentation> | undefined;

      server.watcher.on("all", (_event, path) => {
        if (path.endsWith(".mdx")) bundle = undefined;
      });

      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0];
        if (!path?.startsWith(bundlePath)) return next();

        const filename = path.slice(bundlePath.length);
        const current = bundle ??= indexDocumentation(directory).then(files => {
          // Keep content-addressed chunks available to tabs that loaded the previous index.
          for (const [name, content] of files) {
            if (name.endsWith(".pf_meta") || name.includes("/")) fragments.set(name, content);
          }
          return files;
        });
        void current.then(files => {
          const data = files.get(filename) ?? fragments.get(filename);
          if (!data) {
            response.statusCode = 404;
            response.end();
            return;
          }
          const type = filename.endsWith(".js") ? "text/javascript" : filename.endsWith(".json") ? "application/json" : "application/octet-stream";
          response.setHeader("Content-Type", type);
          response.setHeader("Cache-Control", "no-store");
          response.end(data);
        }).catch(error => {
          if (bundle === current) bundle = undefined;
          next(error);
        });
      });
    },
  };
}
