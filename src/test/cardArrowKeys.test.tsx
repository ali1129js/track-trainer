import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { animalsForLevel } from "../lib/levels";
import { parseCatalogue } from "../lib/schema";
import { cardArrowDirection } from "../lib/shortcuts";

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

const beginnerIds = animalsForLevel(catalogue, "beginner").map((a) => a.id);

describe("TT-29 cardArrowDirection", () => {
  const base = { ctrlKey: false, metaKey: false, altKey: false, target: null };

  it("maps ArrowLeft and ArrowRight and ignores other keys", () => {
    expect(cardArrowDirection({ ...base, key: "ArrowLeft" }, false)).toBe("previous");
    expect(cardArrowDirection({ ...base, key: "ArrowRight" }, false)).toBe("next");
    expect(cardArrowDirection({ ...base, key: "ArrowUp" }, false)).toBeNull();
  });

  it("ignores modifiers, typing targets and the open shortcuts dialog", () => {
    expect(cardArrowDirection({ ...base, key: "ArrowRight", ctrlKey: true }, false)).toBeNull();
    expect(cardArrowDirection({ ...base, key: "ArrowRight", metaKey: true }, false)).toBeNull();
    expect(cardArrowDirection({ ...base, key: "ArrowLeft", altKey: true }, false)).toBeNull();
    expect(cardArrowDirection({ ...base, key: "ArrowLeft" }, true)).toBeNull();
    const input = document.createElement("input");
    expect(cardArrowDirection({ ...base, key: "ArrowLeft", target: input }, false)).toBeNull();
  });
});

describe("TT-29 arrow keys on the animal card", () => {
  it("ArrowRight opens the next animal and ArrowLeft the previous, focusing the heading", async () => {
    setUp("en", "beginner", beginnerIds[1]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Browse animals in this set" });

    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[2]}`));
    await waitFor(() => expect(document.getElementById("card-heading")).toHaveFocus());

    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`));
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[0]}`));
  });

  it("wraps at both ends", async () => {
    setUp("en", "beginner", beginnerIds[0]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Browse animals in this set" });
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    await waitFor(() =>
      expect(window.location.hash).toBe(`#/animals/${beginnerIds[beginnerIds.length - 1]}`),
    );
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[0]}`));
  });

  it("ignores arrow keys with Ctrl, Cmd or Alt held", async () => {
    setUp("en", "beginner", beginnerIds[1]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Browse animals in this set" });
    fireEvent.keyDown(document.body, { key: "ArrowRight", ctrlKey: true });
    fireEvent.keyDown(document.body, { key: "ArrowRight", metaKey: true });
    fireEvent.keyDown(document.body, { key: "ArrowLeft", altKey: true });
    expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`);
  });

  it("ignores arrow keys while the shortcuts dialog is open", async () => {
    const user = userEvent.setup();
    setUp("en", "beginner", beginnerIds[1]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Browse animals in this set" });
    await user.keyboard("?");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`);
  });

  it("ignores arrow keys while typing in a field", async () => {
    setUp("en", "beginner", beginnerIds[1]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Browse animals in this set" });
    const input = document.createElement("input");
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`);
    input.remove();
  });

  it("moves focus to the card heading after the Previous and Next buttons too", async () => {
    const user = userEvent.setup();
    setUp("en", "beginner", beginnerIds[0]!);
    render(<App />);
    const nav = await screen.findByRole("navigation", { name: "Browse animals in this set" });
    await user.click(within(nav).getByRole("button", { name: /Next animal/ }));
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`));
    await waitFor(() => expect(document.getElementById("card-heading")).toHaveFocus());
  });

  it("lists both arrow keys in the shortcuts dialog in English and German", async () => {
    const user = userEvent.setup();
    setUp("de", "beginner", beginnerIds[0]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Tiere in diesem Set durchblättern" });
    await user.keyboard("?");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Vorheriges Tier auf der Tierkarte")).toBeInTheDocument();
    expect(within(dialog).getByText("Nächstes Tier auf der Tierkarte")).toBeInTheDocument();
  });

  it("works in German and moves focus to the heading", async () => {
    setUp("de", "beginner", beginnerIds[0]!);
    render(<App />);
    await screen.findByRole("navigation", { name: "Tiere in diesem Set durchblättern" });
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    await waitFor(() => expect(window.location.hash).toBe(`#/animals/${beginnerIds[1]}`));
    await waitFor(() => expect(document.getElementById("card-heading")).toHaveFocus());
  });
});
