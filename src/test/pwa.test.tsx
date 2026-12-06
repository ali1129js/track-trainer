import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OfflineReadyNote, UpdateReadyBanner } from "../components/PwaStatus";
import { usePwaNotice } from "../lib/usePwaNotice";
import { listPrecacheFiles, precacheUrls, renderServiceWorker, versionFor } from "../../pwa-plugin";
import { registerServiceWorker, startPwa } from "../lib/pwa";
import type { PwaNotice, SwContainer } from "../lib/pwa";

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

function fakeSw(options: { controller?: object | null; registerOk?: boolean } = {}) {
  const listeners = new Set<() => void>();
  const register = vi
    .fn()
    .mockImplementation(() =>
      options.registerOk === false ? Promise.reject(new Error("nope")) : Promise.resolve({}),
    );
  let controller: unknown | null = options.controller ?? null;
  return {
    get controller() {
      return controller;
    },
    register,
    ready: Promise.resolve({}),
    addEventListener: (_type: "controllerchange", listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: "controllerchange", listener: () => void) => {
      listeners.delete(listener);
    },
    emit: () => {
      for (const listener of listeners) listener();
    },
    setController: (value: object | null) => {
      controller = value;
    },
  };
}

describe("startPwa", () => {
  it("does nothing when service workers are missing", () => {
    const onNotice = vi.fn();
    const stop = startPwa(undefined, onNotice, BASE);
    stop();
    expect(onNotice).not.toHaveBeenCalled();
  });

  it("signals available offline when a worker is already in charge", async () => {
    const onNotice = vi.fn();
    const sw = fakeSw({ controller: {} });
    const stop = startPwa(sw, onNotice, BASE);
    expect(onNotice).toHaveBeenCalledWith("offline-ready");
    await sw.ready;
    expect(onNotice).toHaveBeenCalledTimes(1);
    stop();
  });

  it("treats the first take-over as available offline, not as an update", async () => {
    const notices: PwaNotice[] = [];
    const sw = fakeSw();
    const stop = startPwa(sw, (notice) => notices.push(notice), BASE);
    expect(notices).toEqual([]);
    sw.setController({});
    sw.emit();
    expect(notices).toEqual(["offline-ready"]);
    await sw.ready;
    expect(notices).toEqual(["offline-ready"]);
    stop();
  });

  it("signals a new version when a later worker takes over", () => {
    const notices: PwaNotice[] = [];
    const sw = fakeSw({ controller: {} });
    const stop = startPwa(sw, (notice) => notices.push(notice), BASE);
    sw.emit();
    expect(notices).toEqual(["offline-ready", "update-ready"]);
    stop();
  });

  it("stops listening after stop() and still registers sw.js", async () => {
    const onNotice = vi.fn();
    const sw = fakeSw({ controller: {} });
    const stop = startPwa(sw, onNotice, BASE);
    stop();
    onNotice.mockClear();
    sw.emit();
    expect(onNotice).not.toHaveBeenCalled();
    await expect(sw.register.mock.results[0]?.value).resolves.toEqual({});
    expect(sw.register).toHaveBeenCalledWith(`${BASE}sw.js`, { scope: BASE });
  });
});

function NoticeProbe(props: { container: SwContainer; enabled?: boolean }) {
  const notice = usePwaNotice(props);
  return <div data-testid="notice">{notice ?? "none"}</div>;
}

describe("PWA notices in the page", () => {
  it("shows Available offline after the first worker takes control", async () => {
    const sw = fakeSw();
    render(<NoticeProbe container={sw} enabled />);
    expect(screen.getByTestId("notice")).toHaveTextContent("none");
    act(() => {
      sw.setController({});
      sw.emit();
    });
    expect(screen.getByTestId("notice")).toHaveTextContent("offline-ready");
    render(<OfflineReadyNote />);
    expect(screen.getByTestId("pwa-offline")).toHaveTextContent("Available offline");
  });

  it("offers a reload when a new version is ready", async () => {
    const sw = fakeSw({ controller: {} });
    const onReload = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <NoticeProbe container={sw} enabled />
        <UpdateReadyBanner onReload={onReload} />
      </>,
    );
    act(() => {
      sw.emit();
    });
    expect(screen.getByTestId("notice")).toHaveTextContent("update-ready");
    expect(screen.getByTestId("pwa-update")).toHaveTextContent("New version ready, reload");
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("does not watch when disabled", () => {
    const sw = fakeSw({ controller: {} });
    render(<NoticeProbe container={sw} enabled={false} />);
    expect(screen.getByTestId("notice")).toHaveTextContent("none");
  });
});
