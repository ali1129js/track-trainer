import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { quizForLevel } from "../lib/levels";
import { formatQuizResultText } from "../lib/quizResultText";
import { parseCatalogue } from "../lib/schema";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

const catalogue = parseCatalogue(JSON.parse(files["animals.json"] ?? "{}"));
const beginner = quizForLevel(catalogue, "beginner");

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

function setUp(lang: "en" | "de") {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({
      version: 1,
      theme: "gloss",
      scheme: "dark",
      motion: "static",
      level: "beginner",
    }),
  );
  localStorage.setItem(LANG_KEY, lang);
  window.location.hash = "#/quiz";
}

function choiceName(id: string, lang: "en" | "de"): string {
  const animal = catalogue.animals.find((a) => a.id === id);
  if (!animal) return id;
  if (lang === "en") return animal.commonName;
  const overlay = (
    JSON.parse(files["animals.de.json"] ?? "{}") as { animals?: Record<string, { name?: string }> }
  ).animals?.[id];
  return overlay?.name ?? animal.germanName;
}

async function playBeginner(
  user: ReturnType<typeof userEvent.setup>,
  picks: Record<number, string>,
  lang: "en" | "de",
) {
  await user.click(
    await screen.findByRole("button", { name: lang === "en" ? "Start the quiz" : "Quiz starten" }),
  );
  for (let i = 0; i < beginner.length; i += 1) {
    const item = beginner[i];
    if (!item) throw new Error("missing quiz item");
    const want = choiceName(picks[i] ?? item.animalId, lang);
    const buttons = Array.from(document.querySelectorAll<HTMLElement>("fieldset.choices button"));
    const target = buttons.find((b) => b.querySelector(".choice-name")?.textContent === want);
    if (!target) throw new Error("no choice for " + want);
    await user.click(target);
    await screen.findByTestId("quiz-explain");
    await user.keyboard("{Enter}");
  }
  await waitFor(() => expect(screen.getByTestId("quiz-score")).toBeInTheDocument());
}

function mockClipboard(impl: () => Promise<void>) {
  const writeText = vi.fn(impl);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return writeText;
}

beforeEach(() => {
  localStorage.clear();
  mockFetch();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("TT-27 formatQuizResultText", () => {
  it("builds the English text with level, score, result sentence and missed prints", () => {
    const text = formatQuizResultText(
      {
        levelLabel: "Beginner",
        correct: 3,
        total: 5,
        resultSentence: "A good start.",
        missed: [
          { animalName: "Domestic dog", pickedName: "Domestic cat" },
          { animalName: "Roe deer", pickedName: null },
        ],
      },
      "en",
    );
    expect(text).toBe(
      [
        "Beginner",
        "3 out of 5 right.",
        "A good start.",
        "",
        "Missed prints:",
        "- Domestic dog (you picked Domestic cat)",
        "- Roe deer",
      ].join("\n"),
    );
  });

  it("builds the German text with level, score, result sentence and missed prints", () => {
    const text = formatQuizResultText(
      {
        levelLabel: "Einsteiger",
        correct: 3,
        total: 5,
        resultSentence: "Ein guter Anfang.",
        missed: [{ animalName: "Haushund", pickedName: "Hauskatze" }],
      },
      "de",
    );
    expect(text).toBe(
      [
        "Einsteiger",
        "3 von 5 richtig.",
        "Ein guter Anfang.",
        "",
        "Verpasste Abdrücke:",
        "- Haushund (du hast Hauskatze gewählt)",
      ].join("\n"),
    );
  });

  it("says there were no missed prints, in each language", () => {
    const base = { levelLabel: "L", correct: 5, total: 5, resultSentence: "R", missed: [] };
    expect(formatQuizResultText(base, "en").split("\n").at(-1)).toBe(
      "No missed prints this round.",
    );
    expect(
      formatQuizResultText({ ...base, levelLabel: "E" }, "de")
        .split("\n")
        .at(-1),
    ).toBe("Diesmal keine verpassten Abdrücke.");
  });
});

describe("TT-27 Copy result button on the quiz result screen", () => {
  it("sits in the result button row, copies the result and shows Copied", async () => {
    setUp("en");
    const user = userEvent.setup();
    const writeText = mockClipboard(async () => undefined);
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "en");

    const button = screen.getByRole("button", { name: "Copy result" });
    const row = button.closest(".row");
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent("Try the quiz again");
    expect(row).toHaveTextContent("Back to the start");

    await user.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = String(writeText.mock.calls.at(0)?.at(0));
    const lines = copied.split("\n");
    expect(lines[1]).toBe(`${beginner.length - 1} out of ${beginner.length} right.`);
    expect(copied).toContain(screen.getByTestId("quiz-result-copy").textContent ?? "##");
    expect(copied).toContain("- Domestic dog (you picked Domestic cat)");
    expect(lines[0]).toBe(document.querySelector(".eyebrow")?.textContent);

    await waitFor(() => expect(screen.getByTestId("quiz-copy-result")).toHaveTextContent("Copied"));
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("uses the German labels and German result text", async () => {
    setUp("de");
    const user = userEvent.setup();
    const writeText = mockClipboard(async () => undefined);
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "de");

    await user.click(screen.getByRole("button", { name: "Ergebnis kopieren" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = String(writeText.mock.calls.at(0)?.at(0));
    expect(copied).toContain("von");
    expect(copied).toContain("Verpasste Abdrücke:");
    expect(copied).toContain("- Haushund (du hast Hauskatze gewählt)");
    await waitFor(() =>
      expect(screen.getByTestId("quiz-copy-result")).toHaveTextContent("Kopiert"),
    );
  });

  it("goes back to Copy result after 2 seconds", async () => {
    setUp("en");
    const user = userEvent.setup();
    mockClipboard(async () => undefined);
    render(<App />);
    await playBeginner(user, {}, "en");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.click(screen.getByRole("button", { name: "Copy result" }));
    await waitFor(() => expect(screen.getByTestId("quiz-copy-result")).toHaveTextContent("Copied"));
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByTestId("quiz-copy-result")).toHaveTextContent("Copy result");
  });

  it("does not show Copied when the clipboard refuses", async () => {
    setUp("en");
    const user = userEvent.setup();
    mockClipboard(async () => {
      throw new Error("denied");
    });
    render(<App />);
    await playBeginner(user, {}, "en");
    await user.click(screen.getByRole("button", { name: "Copy result" }));
    await waitFor(() =>
      expect(screen.getByTestId("quiz-copy-result")).toHaveTextContent("Copy result"),
    );
    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});
