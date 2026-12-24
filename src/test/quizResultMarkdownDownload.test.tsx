import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { quizForLevel } from "../lib/levels";
import { cleanup } from "@testing-library/react";
import {
  formatQuizResultText,
  QUIZ_RESULT_MARKDOWN_FILENAME,
  quizResultToMarkdown,
} from "../lib/quizResultText";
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

let downloads: string[] = [];
let blobs: Blob[] = [];

beforeEach(() => {
  localStorage.clear();
  mockFetch();
  downloads = [];
  blobs = [];
  Object.defineProperty(URL, "createObjectURL", {
    value: vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:test";
    }),
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const missedInput = {
  levelLabel: "Beginner",
  correct: 3,
  total: 5,
  resultSentence: "A good start.",
  missed: [
    { animalName: "Domestic dog", pickedName: "Domestic cat" },
    { animalName: "Roe deer", pickedName: null },
  ],
};

describe("TT-28 quizResultToMarkdown", () => {
  it("turns the level label into a heading and keeps the rest of the copied text (EN)", () => {
    const md = quizResultToMarkdown(missedInput, "en");
    expect(md).toBe(
      [
        "# Beginner",
        "3 out of 5 right.",
        "A good start.",
        "",
        "Missed prints:",
        "- Domestic dog (you picked Domestic cat)",
        "- Roe deer",
        "",
      ].join("\n"),
    );
    expect(md).toBe(
      `# Beginner\n${formatQuizResultText(missedInput, "en").split("\n").slice(1).join("\n")}\n`,
    );
  });

  it("builds the German Markdown with the level label as heading", () => {
    const input = {
      levelLabel: "Einsteiger",
      correct: 5,
      total: 5,
      resultSentence: "Ein guter Anfang.",
      missed: [],
    };
    expect(quizResultToMarkdown(input, "de")).toBe(
      [
        "# Einsteiger",
        "5 von 5 richtig.",
        "Ein guter Anfang.",
        "",
        "Diesmal keine verpassten Abdrücke.",
        "",
      ].join("\n"),
    );
  });

  it("names the file track-trainer-quiz-result.md", () => {
    expect(QUIZ_RESULT_MARKDOWN_FILENAME).toBe("track-trainer-quiz-result.md");
  });
});

describe("TT-28 Download result .md on the quiz result screen", () => {
  it("sits next to Copy result and saves track-trainer-quiz-result.md with a status (EN)", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "en");

    const copy = screen.getByRole("button", { name: "Copy result" });
    const button = screen.getByRole("button", { name: "Download result .md" });
    expect(copy.nextElementSibling).toBe(button);

    await user.click(button);
    expect(downloads).toEqual(["track-trainer-quiz-result.md"]);
    expect(blobs).toHaveLength(1);
    expect(blobs[0]?.type).toBe("text/markdown;charset=utf-8");
    const text = await blobs[0]!.text();
    expect(text.split("\n")[0]).toBe(`# ${document.querySelector(".eyebrow")?.textContent}`);
    expect(text).toContain(`${beginner.length - 1} out of ${beginner.length} right.`);
    expect(text).toContain("- Domestic dog (you picked Domestic cat)");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Quiz result downloaded as Markdown.");
  });

  it("uses the German label and German Markdown", async () => {
    setUp("de");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "de");

    await user.click(screen.getByRole("button", { name: "Ergebnis als .md herunterladen" }));
    expect(downloads).toEqual(["track-trainer-quiz-result.md"]);
    const text = await blobs[0]!.text();
    expect(text).toContain("Verpasste Abdrücke:");
    expect(text).toContain("- Haushund (du hast Hauskatze gewählt)");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Quiz-Ergebnis als Markdown heruntergeladen.",
    );
  });

  it("keeps the Copy result announcement in the same status", async () => {
    setUp("en");
    const user = userEvent.setup();
    mockClipboard(async () => undefined);
    render(<App />);
    await playBeginner(user, {}, "en");

    await user.click(screen.getByRole("button", { name: "Download result .md" }));
    expect(screen.getByRole("status")).toHaveTextContent("Quiz result downloaded as Markdown.");
    await user.click(screen.getByRole("button", { name: "Copy result" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Copied"));
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });
});
