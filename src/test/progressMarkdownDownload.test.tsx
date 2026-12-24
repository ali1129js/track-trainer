import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/I18nContext";
import type { Lang } from "../i18n/lang";
import { loadProgress, recordAttempt } from "../lib/progress";
import { PROGRESS_MARKDOWN_FILENAME, progressToMarkdown } from "../lib/progressMarkdown";
import { parseCatalogue } from "../lib/schema";
import { Home } from "../screens/Home";

const catalogue = parseCatalogue(
  JSON.parse(readFileSync(resolve(process.cwd(), "public/animals.json"), "utf8")),
);

let downloads: string[] = [];
let blobs: Blob[] = [];

beforeEach(() => {
  localStorage.clear();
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
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderHome(lang: Lang) {
  render(
    <I18nProvider lang={lang}>
      <Home
        catalogue={catalogue}
        levelId="beginner"
        onQuiz={vi.fn()}
        onLookup={vi.fn()}
        onBrowse={vi.fn()}
      />
    </I18nProvider>,
  );
}

describe("TT-26 Download .md on Home", () => {
  it("names the file track-trainer-progress.md", () => {
    expect(PROGRESS_MARKDOWN_FILENAME).toBe("track-trainer-progress.md");
  });

  it("downloads the same English Markdown as Copy as Markdown and shows the status", async () => {
    recordAttempt({ level: "beginner", correct: 3, total: 5, at: 1000 });
    renderHome("en");
    const copy = screen.getByRole("button", { name: "Copy as Markdown" });
    const download = screen.getByRole("button", { name: "Download .md" });
    expect(copy.nextElementSibling).toBe(download);

    fireEvent.click(download);

    expect(downloads).toEqual(["track-trainer-progress.md"]);
    expect(blobs).toHaveLength(1);
    expect(blobs[0]?.type).toBe("text/markdown;charset=utf-8");
    expect(await blobs[0]!.text()).toBe(progressToMarkdown(loadProgress(), "en"));
    expect(await screen.findByRole("status")).toHaveTextContent("Progress downloaded as Markdown.");
  });

  it("downloads the German Markdown and shows the German status", async () => {
    recordAttempt({ level: "advanced", correct: 4, total: 5, at: 1000 });
    renderHome("de");
    fireEvent.click(screen.getByRole("button", { name: "Als .md herunterladen" }));

    expect(downloads).toEqual(["track-trainer-progress.md"]);
    const text = await blobs[0]!.text();
    expect(text).toBe(progressToMarkdown(loadProgress(), "de"));
    expect(text).toContain("| Fortgeschritten | 4 | 5 | 80% |");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Fortschritt als Markdown heruntergeladen.",
    );
  });
});
