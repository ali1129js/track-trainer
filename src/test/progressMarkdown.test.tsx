import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/I18nContext";
import { loadProgress, recordAttempt } from "../lib/progress";
import { escapeMdCell, progressToMarkdown } from "../lib/progressMarkdown";
import { parseCatalogue } from "../lib/schema";
import { Home } from "../screens/Home";

const catalogue = parseCatalogue(
  JSON.parse(readFileSync(resolve(process.cwd(), "public/animals.json"), "utf8")),
);

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("progressMarkdown", () => {
  it("escapes pipes and newlines", () => {
    expect(escapeMdCell("A | B\nC")).toBe("A \\| B C");
  });

  it("formats EN and DE markdown progress tables", () => {
    recordAttempt({ level: "beginner", correct: 4, total: 5, at: 1000 });
    const progress = loadProgress();

    const en = progressToMarkdown(progress, "en");
    expect(en).toContain("# Track Trainer Progress");
    expect(en).toContain("| Topic | Correct | Seen | % |");
    expect(en).toContain("| Beginner | 4 | 5 | 80% |");
    expect(en).toContain("| Advanced | 0 | 0 | 0% |");

    const de = progressToMarkdown(progress, "de");
    expect(de).toContain("# Track Trainer Fortschritt");
    expect(de).toContain("| Thema | Richtig | Gesehen | % |");
    expect(de).toContain("| Einsteiger | 4 | 5 | 80% |");
  });
});

describe("Home Copy as Markdown button", () => {
  it("copies DE progress markdown and announces polite status", async () => {
    recordAttempt({ level: "beginner", correct: 3, total: 5, at: 1000 });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <I18nProvider lang="de">
        <Home
          catalogue={catalogue}
          levelId="beginner"
          onQuiz={vi.fn()}
          onLookup={vi.fn()}
          onBrowse={vi.fn()}
        />
      </I18nProvider>,
    );

    const btn = await screen.findByRole("button", { name: "Als Markdown kopieren" });
    fireEvent.click(btn);

    expect(await screen.findByText("Fortschritt als Markdown kopiert.")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("| Einsteiger | 3 | 5 | 60% |"));
  });
});
