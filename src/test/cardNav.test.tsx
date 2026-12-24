import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { animalsForLevel } from "../lib/levels";
import { parseCatalogue } from "../lib/schema";
import { neighbouringAnimals } from "../lib/cardNav";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

const catalogue = parseCatalogue(JSON.parse(files["animals.json"] ?? "{}"));

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const name = String(url).split("/").pop() ?? "";
      const body = files[name];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
}

function setUp(lang: "en" | "de", level: "beginner" | "advanced", animalId: string) {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({ version: 1, theme: "gloss", scheme: "dark", motion: "static", level }),
  );
  localStorage.setItem(LANG_KEY, lang);
  window.location.hash = `#/animals/${animalId}`;
}

beforeEach(() => {
  localStorage.clear();
  mockFetch();
});

describe("TT-25 neighbouringAnimals", () => {
  it("follows the level's list order", () => {
    const ids = animalsForLevel(catalogue, "beginner").map((a) => a.id);
    expect(neighbouringAnimals(catalogue, "beginner", ids[1]!)).toEqual({
      previous: ids[0],
      next: ids[2],
    });
  });

  it("wraps from the last animal to the first and from the first to the last", () => {
    const ids = animalsForLevel(catalogue, "advanced").map((a) => a.id);
    expect(neighbouringAnimals(catalogue, "advanced", ids[ids.length - 1]!)).toEqual({
      previous: ids[ids.length - 2],
      next: ids[0],
    });
    expect(neighbouringAnimals(catalogue, "advanced", ids[0]!)).toEqual({
      previous: ids[ids.length - 1],
      next: ids[1],
    });
  });

  it("only uses animals in the current level", () => {
    const beginnerIds = new Set(animalsForLevel(catalogue, "beginner").map((a) => a.id));
    for (const id of beginnerIds) {
      const n = neighbouringAnimals(catalogue, "beginner", id);
      expect(n).not.toBeNull();
      expect(beginnerIds.has(n!.previous)).toBe(true);
      expect(beginnerIds.has(n!.next)).toBe(true);
    }
  });

  it("returns null for an animal that is not in the level", () => {
    const outside = catalogue.animals.find(
      (a) => !animalsForLevel(catalogue, "beginner").some((b) => b.id === a.id),
    );
    expect(outside).toBeDefined();
    expect(neighbouringAnimals(catalogue, "beginner", outside!.id)).toBeNull();
  });
});

describe("TT-25 Previous and Next buttons on the animal card", () => {
  it("moves to the next and previous animal in English", async () => {
    const user = userEvent.setup();
    const ids = animalsForLevel(catalogue, "beginner").map((a) => a.id);
    setUp("en", "beginner", ids[0]!);
    render(<App />);
    const nav = await screen.findByRole("navigation", { name: "Browse animals in this set" });
    await user.click(within(nav).getByRole("button", { name: /Next animal/ }));
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${ids[1]}`));
    const nav2 = await screen.findByRole("navigation", { name: "Browse animals in this set" });
    await user.click(within(nav2).getByRole("button", { name: /Previous animal/ }));
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${ids[0]}`));
  });

  it("wraps from the last beginner animal to the first with Next", async () => {
    const user = userEvent.setup();
    const ids = animalsForLevel(catalogue, "beginner").map((a) => a.id);
    setUp("en", "beginner", ids[ids.length - 1]!);
    render(<App />);
    const nav = await screen.findByRole("navigation", { name: "Browse animals in this set" });
    const next = within(nav).getByRole("button", { name: /Next animal/ });
    const first = catalogue.animals.find((a) => a.id === ids[0])!;
    expect(next).toHaveTextContent(first.commonName);
    await user.click(next);
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${ids[0]}`));
  });

  it("shows German labels and wraps with Previous", async () => {
    const user = userEvent.setup();
    const ids = animalsForLevel(catalogue, "beginner").map((a) => a.id);
    setUp("de", "beginner", ids[0]!);
    render(<App />);
    const nav = await screen.findByRole("navigation", {
      name: "Tiere in diesem Set durchblättern",
    });
    expect(within(nav).getByRole("button", { name: /Nächstes Tier/ })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: /Vorheriges Tier/ }));
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${ids[ids.length - 1]}`));
  });
});
