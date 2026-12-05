import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import type { Plugin } from "vite";

/** All files under dir as URLs relative to the app base, sorted, without the service worker itself. */
export function listPrecacheFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(path.relative(dir, full).split(path.sep).join("/"));
    }
  };
  walk(dir);
  return out.filter((file) => file !== "sw.js").sort();
}

/** Turn file paths into URLs under base. index.html is also cached as the bare base URL. */
export function precacheUrls(files: string[], base: string): string[] {
  const urls = files.map((file) => base + file);
  if (files.includes("index.html")) urls.unshift(base);
  return urls;
}

export function versionFor(dir: string, files: string[]): string {
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(dir, file)));
  }
  return hash.digest("hex").slice(0, 12);
}

export function renderServiceWorker(template: string, urls: string[], version: string): string {
  return template
    .replace("__VERSION__", version)
    .replace("__PRECACHE__", JSON.stringify(urls, null, 2));
}

/** Writes dist/sw.js after the build, listing every built file so a first visit caches the whole app. */
export function pwaPlugin(): Plugin {
  let outDir = "dist";
  let base = "/";
  return {
    name: "track-trainer-pwa",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      base = config.base;
    },
    closeBundle() {
      const files = listPrecacheFiles(outDir);
      const template = fs.readFileSync(path.resolve("pwa/sw.template.js"), "utf8");
      const sw = renderServiceWorker(
        template,
        precacheUrls(files, base),
        versionFor(outDir, files),
      );
      fs.writeFileSync(path.join(outDir, "sw.js"), sw);
    },
  };
}
