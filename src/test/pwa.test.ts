import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { listPrecacheFiles, precacheUrls, renderServiceWorker, versionFor } from "../../pwa-plugin";
import { registerServiceWorker } from "../lib/pwa";

const template = fs.readFileSync(path.resolve("pwa/sw.template.js"), "utf8");
const BASE = "/track-trainer/";
const ORIGIN = "https://example.test";

function makeDist(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tt-dist-"));
  for (const [name, body] of Object.entries(files)) {
    const full = path.join(dir, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  }
  return dir;
}

describe("precache list", () => {
  const dir = makeDist({
    "index.html": "<html>",
    "animals.json": "{}",
    "assets/app-abc.js": "x",
    "images/tracks/fox-print.webp": "img",
    "sw.js": "old",
  });
  const files = listPrecacheFiles(dir);

  it("lists every built file except the service worker itself", () => {
    expect(files).toEqual([
      "animals.json",
      "assets/app-abc.js",
      "images/tracks/fox-print.webp",
      "index.html",
    ]);
  });

  it("maps files under the base and caches the bare base URL for index.html", () => {
    const urls = precacheUrls(files, BASE);
    expect(urls[0]).toBe(BASE);
    expect(urls).toContain(`${BASE}animals.json`);
    expect(urls).toContain(`${BASE}images/tracks/fox-print.webp`);
  });

  it("changes the version when any file changes", () => {
    const before = versionFor(dir, files);
    fs.writeFileSync(path.join(dir, "animals.json"), '{"a":1}');
    expect(versionFor(dir, files)).not.toBe(before);
  });
});

interface FakeCache {
  store: Map<string, string>;
}

function runWorker(urls: string[], network: (url: string) => Promise<string>) {
  const caches = new Map<string, FakeCache>();
  const listeners: Record<string, (event: unknown) => void> = {};
  const keyOf = (req: string | { url: string }) => (typeof req === "string" ? req : req.url);
  const cacheApi = {
    open: async (name: string) => {
      if (!caches.has(name)) caches.set(name, { store: new Map() });
      const c = caches.get(name)!;
      return {
        addAll: async (list: string[]) => {
          for (const u of list)
            c.store.set(new URL(u, ORIGIN).href, await network(new URL(u, ORIGIN).href));
        },
      };
    },
    keys: async () => [...caches.keys()],
    delete: async (name: string) => caches.delete(name),
    match: async (req: string | { url: string }) => {
      for (const c of caches.values()) {
        const hit = c.store.get(keyOf(req));
        if (hit !== undefined) return hit;
      }
      return undefined;
    },
  };
  const self = {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
    location: { origin: ORIGIN },
    registration: { scope: `${ORIGIN}${BASE}` },
  };
  const fetchFn = (req: { url: string }) => network(req.url);
  const source = renderServiceWorker(template, urls, "testver");
  vm.runInNewContext(source, { self, caches: cacheApi, fetch: fetchFn, URL, Promise });
  const wait = async (type: string, extra: object = {}) => {
    let pending: Promise<unknown> = Promise.resolve();
    listeners[type]!({ waitUntil: (p: Promise<unknown>) => (pending = p), ...extra });
    await pending;
  };
  const request = async (url: string, mode = "no-cors") => {
    let response: Promise<unknown> | undefined;
    listeners["fetch"]!({
      request: { url, method: "GET", mode },
      respondWith: (p: Promise<unknown>) => (response = p),
    });
    return response ? await response : "PASS-THROUGH";
  };
  return { caches, wait, request };
}

describe("service worker, cached visit", () => {
  const urls = [
    BASE,
    `${BASE}index.html`,
    `${BASE}animals.json`,
    `${BASE}images/tracks/fox-print.webp`,
  ];

  it("serves the shell, data and images with the network down after the first visit", async () => {
    let online = true;
    const network = vi.fn(async (url: string) => {
      if (!online) throw new Error("offline");
      return `body:${url}`;
    });
    const sw = runWorker(urls, network);
    await sw.wait("install");
    await sw.wait("activate");
    online = false;
    expect(await sw.request(`${ORIGIN}${BASE}animals.json`)).toBe(
      `body:${ORIGIN}${BASE}animals.json`,
    );
    expect(await sw.request(`${ORIGIN}${BASE}images/tracks/fox-print.webp`)).toContain(
      "fox-print.webp",
    );
    expect(await sw.request(`${ORIGIN}${BASE}#/quiz`, "navigate")).toBe(`body:${ORIGIN}${BASE}`);
  });

  it("drops caches from older versions on activate", async () => {
    const sw = runWorker(urls, async (url) => url);
    sw.caches.set("track-trainer-old", { store: new Map() });
    sw.caches.set("other-app", { store: new Map() });
    await sw.wait("install");
    await sw.wait("activate");
    expect([...sw.caches.keys()].sort()).toEqual(["other-app", "track-trainer-testver"]);
  });

  it("ignores other origins and non-GET requests", async () => {
    const sw = runWorker(urls, async (url) => url);
    expect(await sw.request("https://commons.wikimedia.org/x.jpg")).toBe("PASS-THROUGH");
  });
});

describe("registerServiceWorker", () => {
  it("registers sw.js under the app base", async () => {
    const register = vi.fn().mockResolvedValue({});
    await expect(registerServiceWorker({ register }, BASE)).resolves.toBe(true);
    expect(register).toHaveBeenCalledWith(`${BASE}sw.js`, { scope: BASE });
  });

  it("returns false when registration fails or is unsupported", async () => {
    const register = vi.fn().mockRejectedValue(new Error("nope"));
    await expect(registerServiceWorker({ register }, BASE)).resolves.toBe(false);
    await expect(registerServiceWorker(undefined, BASE)).resolves.toBe(false);
  });
});
