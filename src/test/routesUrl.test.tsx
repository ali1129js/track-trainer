import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { parseCatalogue } from "../lib/schema";
import { buildViewUrl, parseSearch, resolveInitialView } from "../lib/routes";

const rawCatalogue = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/animals.json"), "utf8"),
) as unknown;
const parsedCatalogue = parseCatalogue(rawCatalogue);
const firstAnimal = parsedCatalogue.animals[0]!;

afterEach(() => {
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("routes URL helpers", () => {
  it("parses valid ?view= and animal deep links, returning null for unknown values", () => {
    expect(parseSearch("?view=quiz")).toEqual({ name: "quiz" });
    expect(parseSearch("?view=animals")).toEqual({ name: "list" });
    expect(parseSearch("?view=card&animal=red-fox")).toEqual({ name: "card", id: "red-fox" });
    expect(parseSearch("?animal=red-fox")).toEqual({ name: "card", id: "red-fox" });
    expect(parseSearch("?view=unknown")).toBeNull();
    expect(parseSearch("?view=card&animal=BAD_ID!")).toBeNull();
    expect(parseSearch("")).toBeNull();
  });

  it("falls back to hash then home when ?view= is unknown", () => {
    expect(resolveInitialView("?view=quiz", "#/lookup")).toEqual({ name: "quiz" });
    expect(resolveInitialView("?view=nope", "#/lookup")).toEqual({ name: "lookup" });
    expect(resolveInitialView("?view=nope", "")).toEqual({ name: "home" });
  });

  it("builds relative URLs preserving unrelated query params", () => {
    expect(buildViewUrl("/", "?foo=1", { name: "card", id: "red-fox" })).toBe(
      "/?foo=1&view=card&animal=red-fox#/animals/red-fox",
    );
    expect(buildViewUrl("/", "?foo=1&animal=red-fox", { name: "quiz" })).toBe(
      "/?foo=1&view=quiz#/quiz",
    );
  });
});

describe("App URL deep-link integration", () => {
  function mockFetchCatalogue() {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("animals.json")) {
        return new Response(JSON.stringify(rawCatalogue), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not found", { status: 404 });
    });
  }

  it("opens directly to an animal card via ?view=card&animal=<id>", async () => {
    mockFetchCatalogue();
    window.history.replaceState(null, "", `/?view=card&animal=${firstAnimal.id}`);
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: firstAnimal.commonName })).toBeInTheDocument();
    });
  });

  it("falls back to home for unknown ?view= while preserving saved DE language", async () => {
    mockFetchCatalogue();
    window.localStorage.setItem("track-trainer.lang", "de");
    window.history.replaceState(null, "", "/?view=does-not-exist");
    render(<App />);
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("de");
    });
  });
});
