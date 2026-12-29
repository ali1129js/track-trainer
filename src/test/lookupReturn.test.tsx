import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { createI18n } from "../i18n/strings";
import { PROGRESS_KEY } from "../lib/progress";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};
const en = createI18n("en").t;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = files[String(url).split("/").pop() ?? ""];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

const user = () => userEvent.setup();

async function start(hash = "#/lookup", lang: "en" | "de" = "en") {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({
      version: 1,
      theme: "gloss",
      scheme: "dark",
      motion: "static",
      level: "advanced",
    }),
  );
  localStorage.setItem(LANG_KEY, lang);
  window.history.replaceState(null, "", "/" + hash);
  const view = render(<App />);
  await waitFor(() => expect(screen.queryByText(en("app.loadingTitle"))).not.toBeInTheDocument());
  await waitFor(() => expect(document.querySelector("main [aria-busy]")).toBeNull());
  return view;
}

function clue(
  question: "lookup.q.toes" | "lookup.q.claws",
  answer: string,
  lang: "en" | "de" = "en",
) {
  const t = createI18n(lang).t;
  return within(screen.getByRole("group", { name: t(question) })).getByRole("button", {
    name: answer,
  });
}

async function chooseClues() {
  const u = user();
  await screen.findByRole("group", { name: en("lookup.q.toes") });
  await u.click(clue("lookup.q.toes", "4"));
  await u.click(clue("lookup.q.claws", "Yes"));
  return resultNames();
}

function resultNames() {
  return within(screen.getByTestId("lookup-results"))
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

function lookupAnimal(id: string): HTMLElement {
  const button = within(screen.getByTestId("lookup-results"))
    .getAllByRole("button")
    .find((item) => item.getAttribute("data-lookup-animal") === id);
  if (!button) throw new Error("animal not in lookup results: " + id);
  return button;
}

function expectCleared() {
  expect(clue("lookup.q.toes", "4")).toHaveAttribute("aria-pressed", "false");
  expect(clue("lookup.q.claws", "Yes")).toHaveAttribute("aria-pressed", "false");
}

async function navigateHash(hash: string) {
  act(() => {
    window.history.replaceState(null, "", "/" + hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("TT-32 return to the lookup with the same clues", () => {
  it("returns from a card with the same clues and results and focuses that animal", async () => {
    const u = user();
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, saved: "synthetic" }));
    await start();
    const before = await chooseClues();
    const storageBefore = JSON.stringify({ ...localStorage });

    await u.click(lookupAnimal("red-fox"));
    expect(window.location.hash).toBe("#/animals/red-fox");
    expect(JSON.stringify({ ...localStorage })).toBe(storageBefore);

    await u.click(screen.getByRole("button", { name: "Back to lookup" }));
    expect(window.location.hash).toBe("#/lookup");
    expect(clue("lookup.q.toes", "4")).toHaveAttribute("aria-pressed", "true");
    expect(clue("lookup.q.claws", "Yes")).toHaveAttribute("aria-pressed", "true");
    expect(resultNames()).toEqual(before);
    expect(lookupAnimal("red-fox")).toHaveFocus();

    await u.click(lookupAnimal("domestic-dog"));
    await u.click(screen.getByRole("button", { name: "Back to lookup" }));
    expect(lookupAnimal("domestic-dog")).toHaveFocus();
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(
      JSON.stringify({ version: 1, saved: "synthetic" }),
    );
  });

  it.each(["next", "arrow", "lookalike"] as const)(
    "keeps the return path after moving to another card with %s",
    async (way) => {
      const u = user();
      await start();
      const before = await chooseClues();
      await u.click(lookupAnimal("domestic-dog"));

      if (way === "next") {
        const nav = screen.getByRole("navigation", { name: "Browse animals in this set" });
        await u.click(within(nav).getByRole("button", { name: /Next animal/ }));
      } else if (way === "arrow") {
        fireEvent.keyDown(document.body, { key: "ArrowRight" });
      } else {
        await u.click(screen.getByRole("button", { name: "Grey wolf" }));
      }
      await waitFor(() => expect(window.location.hash).not.toBe("#/animals/domestic-dog"));

      await u.click(screen.getByRole("button", { name: "Back to lookup" }));
      expect(resultNames()).toEqual(before);
      expect(clue("lookup.q.toes", "4")).toHaveAttribute("aria-pressed", "true");
      expect(lookupAnimal("domestic-dog")).toHaveFocus();
    },
  );

  it("keeps the clues when returning from the measurement screen", async () => {
    const u = user();
    await start();
    const before = await chooseClues();
    await u.click(screen.getByRole("button", { name: en("lookup.measureLink") }));
    expect(window.location.hash).toBe("#/measure");
    await u.click(screen.getByRole("button", { name: en("measure.useInLookup") }));
    expect(window.location.hash).toBe("#/lookup");
    expect(clue("lookup.q.toes", "4")).toHaveAttribute("aria-pressed", "true");
    expect(clue("lookup.q.claws", "Yes")).toHaveAttribute("aria-pressed", "true");
    expect(resultNames()).toEqual(before);
  });

  it("keeps Back to the animal list for cards opened from the list", async () => {
    const u = user();
    await start("#/");
    await u.click(await screen.findByRole("button", { name: /Animal cards/ }));
    await u.click(screen.getByRole("button", { name: /Red fox/ }));
    expect(screen.queryByRole("button", { name: "Back to lookup" })).not.toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Back" }));
    expect(window.location.hash).toBe("#/animals");
  });

  it("keeps Back to the animal list for a direct link", async () => {
    const u = user();
    await start("#/animals/red-fox");
    await u.click(await screen.findByRole("button", { name: "Back" }));
    expect(window.location.hash).toBe("#/animals");
  });

  it("clears the clues with Clear clues", async () => {
    const u = user();
    await start();
    await chooseClues();
    await u.click(lookupAnimal("red-fox"));
    await u.click(screen.getByRole("button", { name: "Back to lookup" }));
    await u.click(screen.getByRole("button", { name: "Clear clues" }));
    expectCleared();
    await u.click(lookupAnimal("red-fox"));
    await u.click(screen.getByRole("button", { name: "Back to lookup" }));
    expectCleared();
  });

  it.each(["lookup", "card", "measure"] as const)(
    "clears the clues when leaving the %s screen for Home",
    async (from) => {
      const u = user();
      await start();
      await chooseClues();
      if (from === "card") {
        await u.click(lookupAnimal("red-fox"));
        await navigateHash("#/");
      } else if (from === "measure") {
        await u.click(screen.getByRole("button", { name: en("lookup.measureLink") }));
      }
      if (from !== "card") {
        await u.click(
          screen.getByRole("button", {
            name: from === "measure" ? en("measure.backToStart") : en("common.backToStart"),
          }),
        );
      }
      await u.click(screen.getByRole("button", { name: /What am I looking at/ }));
      expectCleared();
    },
  );

  it.each([
    ["#/quiz", "quiz"],
    ["#/animals", "animals"],
  ])("clears the clues when leaving for %s", async (hash) => {
    const u = user();
    await start();
    await chooseClues();
    await u.click(lookupAnimal("red-fox"));
    await navigateHash(hash);
    await navigateHash("#/lookup");
    expectCleared();
  });

  it("clears the clues when changing the level, on a card and on the lookup", async () => {
    const u = user();
    await start();
    await chooseClues();
    await u.click(lookupAnimal("domestic-dog"));

    const levels = () => within(screen.getByRole("group", { name: en("level.label") }));
    await u.click(levels().getByRole("button", { name: "Beginner" }));
    expect(window.location.hash).toBe("#/animals/domestic-dog");
    await u.click(screen.getByRole("button", { name: "Back" }));
    expect(window.location.hash).toBe("#/animals");

    await u.click(screen.getByRole("button", { name: en("common.backToStart") }));
    await u.click(screen.getByRole("button", { name: /What am I looking at/ }));
    expectCleared();

    await chooseClues();
    await u.click(levels().getByRole("button", { name: "Advanced" }));
    expectCleared();
  });

  it("does not keep clues after a reload", async () => {
    const view = await start();
    await chooseClues();
    view.unmount();
    render(<App />);
    await screen.findByRole("group", { name: en("lookup.q.toes") });
    expectCleared();
  });

  it("labels the return button in German", async () => {
    const u = user();
    const de = createI18n("de").t;
    await start("#/lookup", "de");
    await screen.findByRole("group", { name: de("lookup.q.toes") });
    await u.click(clue("lookup.q.toes", "4", "de"));
    await u.click(lookupAnimal("red-fox"));
    await u.click(screen.getByRole("button", { name: "Zurück zur Spurensuche" }));
    expect(clue("lookup.q.toes", "4", "de")).toHaveAttribute("aria-pressed", "true");
    expect(lookupAnimal("red-fox")).toHaveFocus();
  });
});
