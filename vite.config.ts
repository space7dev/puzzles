import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The project folder with its real spelling. On Windows a terminal opened at
 * "e:\pic_match" and Vite's resolver ("E:/pic_match") would otherwise disagree,
 * and modules imported by main.tsx were bundled twice (each copy with its
 * own state).
 */
const root = realpathSync.native(fileURLToPath(new URL(".", import.meta.url)));

const publicDir = join(root, "public");

/** Every file under public/, as URL paths relative to the site root. */
function publicFiles(dir = publicDir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? publicFiles(path)
      : [relative(publicDir, path).split("\\").join("/")];
  });
}

/**
 * Writes sw.js at build time with the list of every built file, so the whole
 * app (all games, sample pictures, icons) works offline after one visit.
 */
function offlineServiceWorker(): Plugin {
  return {
    name: "offline-service-worker",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const statics = publicFiles();
      const files = [...new Set([...Object.keys(bundle), ...statics, "index.html"])]
        .filter((file) => !file.endsWith(".map") && file !== "sw.js")
        .sort();
      // Built files have content hashes in their names; public files don't,
      // so their contents go into the version too.
      const hash = createHash("sha256").update(files.join("\n"));
      for (const file of statics) hash.update(readFileSync(join(publicDir, file)));
      for (const output of Object.values(bundle))
        if (output.type === "asset" && output.fileName === "index.html") hash.update(output.source);
      const css = Object.values(bundle)
        .filter((output) => output.type === "asset" && output.fileName.endsWith(".css"))
        .map((output) => String((output as { source: string | Uint8Array }).source))
        .join("\n");
      const fontCss = [
        ...new Set([...css.matchAll(/https:\/\/fonts\.googleapis\.com\/css2\?[^"')\s]+/g)].map((m) => m[0])),
      ];
      const template = readFileSync(join(root, "src/pwa/service-worker.js"), "utf8");
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: [
          `const VERSION = ${JSON.stringify(hash.digest("hex").slice(0, 12))};`,
          `const PRECACHE = ${JSON.stringify(files)};`,
          `const FONT_CSS = ${JSON.stringify(fontCss)};`,
          template,
        ].join("\n"),
      });
    },
  };
}

export default defineConfig({ root, plugins: [react(), offlineServiceWorker()] });
