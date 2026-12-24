import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { parseCatalogue } from "../lib/schema";
import { animalMatchesQuery, filterAnimalsByQuery, normalizeSearch } from "../lib/animalSearch";
import { buildListQueryUrl, buildViewUrl, readListQuery } from "../lib/routes";

const rawCatalogue = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/animals.json"), "utf8"),
) as unknown;
const rawGerman = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/animals.de.json"), "utf8"),
) as unknown;
const catalogue = parseCatalogue(rawCatalogue);
const fox = catalogue.animals.find((a) => a.id === "red-fox")!;
const squirrel = catalogue.animals.find((a) => a.id === "red-squirrel")!;

afterEach(() => {
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("animalSearch (TT-23)", () => {
  it("normalizes case, spaces and accents", () => {
    expect(normalizeSearch("  Eichhörnchen ")).toBe("eichhornchen");
    expect(normalizeSearch("VÖGEL")).toBe("vogel");
  });

  it("matches English and German names, case and accent insensitive", () => {
    expect(animalMatchesQuery(fox, "FOX")).toBe(true);
    expect(animalMatchesQuery(fox, "rotfuchs")).toBe(true);
    expect(animalMatchesQuery(squirrel, "eichhornchen")).toBe(true);
    expect(animalMatchesQuery(fox, "wildschwein")).toBe(false);
  });

  it("matches every word of a multi-word query and treats a blank query as all", () => {
    expect(animalMatchesQuery(fox, "red fox")).toBe(true);
    expect(animalMatchesQuery(fox, "red boar")).toBe(false);
    expect(filterAnimalsByQuery(catalogue.animals, "   ")).toHaveLength(catalogue.animals.length);
  });

  it("uses extra names, so English names match when the German overlay replaced them", () => {
    const germanFox = { ...fox, commonName: "Rotfuchs", germanName: "Rotfuchs" };
    expect(animalMatchesQuery(germanFox, "fox")).toBe(false);
    expect(animalMatchesQuery(germanFox, "fox", ["Red fox", "Rotfuchs"])).toBe(true);
  });
});

describe("routes ?q= helpers (TT-23)", () => {
  it("reads ?q= and caps its length", () => {
    expect(readListQuery("?view=animals&q=fuchs")).toBe("fuchs");
    expect(readListQuery("?view=animals")).toBe("");
    expect(readListQuery(`?q=${"a".repeat(150)}`)).toHaveLength(100);
  });

  it("sets or removes ?q= and keeps other params and the hash", () => {
    expect(buildListQueryUrl("/", "?view=animals", "#/animals", "red fox")).toBe(
      "/?view=animals&q=red+fox#/animals",
    );
    expect(buildListQueryUrl("/", "?view=animals&q=fox", "#/animals", "  ")).toBe(
      "/?view=animals#/animals",
    );
  });

  it("drops ?q= when leaving the animal list", () => {
    expect(buildViewUrl("/", "?view=animals&q=fox", { name: "list" })).toBe(
      "/?view=animals&q=fox#/animals",
    );
    expect(buildViewUrl("/", "?view=animals&q=fox", { name: "home" })).toBe("/?view=home#/");
  });
});

describe("Animal list search UI (TT-23)", () => {
  function mockFetch() {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("animals.de.json")) {
        return new Response(JSON.stringify(rawGerman), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("animals.json")) {
        return new Response(JSON.stringify(rawCatalogue), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not found", { status: 404 });
    });
  }

  function useEnglishAdvanced() {
    window.localStorage.setItem("track-trainer.lang", JSON.stringify("en"));
    window.localStorage.setItem("track-trainer.prefs", JSON.stringify({ level: "advanced" }));
  }

  const cards = () => document.querySelectorAll("ul.card-grid > li").length;

  it("starts from ?q= in the URL", async () => {
    mockFetch();
    useEnglishAdvanced();
    window.history.replaceState(null, "", "/?view=animals&q=fuchs");
    render(<App />);
    const input = await screen.findByRole("searchbox", { name: "Search animals" });
    expect(input).toHaveValue("fuchs");
    await waitFor(() => expect(cards()).toBe(1));
    expect(screen.getByRole("heading", { level: 3, name: /Red fox/ })).toBeInTheDocument();
  });

  it("filters as the user types and writes ?q= to the URL", async () => {
    mockFetch();
    useEnglishAdvanced();
    window.history.replaceState(null, "", "/?view=animals");
    const user = userEvent.setup();
    render(<App />);
    const input = await screen.findByRole("searchbox", { name: "Search animals" });
    const total = cards();
    expect(total).toBeGreaterThan(1);

    await user.type(input, "eichhornchen");
    await waitFor(() => expect(cards()).toBe(1));
    expect(new URLSearchParams(window.location.search).get("q")).toBe("eichhornchen");
    expect(screen.getByTestId("list-search-count")).toHaveTextContent(
      `1 of ${total} animals matches`,
    );

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    await waitFor(() => expect(cards()).toBe(total));
    expect(new URLSearchParams(window.location.search).has("q")).toBe(false);
    expect(input).toHaveValue("");
  });

  it("shows an empty message when nothing matches", async () => {
    mockFetch();
    useEnglishAdvanced();
    window.history.replaceState(null, "", "/?view=animals&q=zzzz");
    render(<App />);
    expect(await screen.findByTestId("list-search-empty")).toHaveTextContent(
      "No animals match your search.",
    );
    expect(cards()).toBe(0);
  });

  it("matches English names in the German UI", async () => {
    mockFetch();
    window.localStorage.setItem("track-trainer.lang", JSON.stringify("de"));
    window.localStorage.setItem("track-trainer.prefs", JSON.stringify({ level: "advanced" }));
    window.history.replaceState(null, "", "/?view=animals&q=squirrel");
    render(<App />);
    const input = await screen.findByRole("searchbox", { name: "Tiere suchen" });
    expect(input).toHaveValue("squirrel");
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 3, name: /Eichhörnchen/ })).toBeInTheDocument(),
    );
    expect(cards()).toBe(1);
  });

  it("removes ?q= after leaving the list", async () => {
    mockFetch();
    useEnglishAdvanced();
    window.history.replaceState(null, "", "/?view=animals&q=fox");
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("searchbox", { name: "Search animals" });
    const panel = screen.getByRole("searchbox").closest("section")!;
    await user.click(within(panel).getByRole("button", { name: /start/i }));
    await waitFor(() => expect(new URLSearchParams(window.location.search).has("q")).toBe(false));
  });
});
