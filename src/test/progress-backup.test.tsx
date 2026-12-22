import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "../i18n/I18nContext";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Catalogue } from "../lib/schema";
import {
  PROGRESS_KEY,
  exportProgressBackup,
  importProgressBackup,
  loadProgress,
  recordAttempt,
} from "../lib/progress";
import { Home } from "../screens/Home";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("progress JSON backup (TT-15)", () => {
  it("exports and imports a v1 backup round-trip", () => {
    recordAttempt({ level: "beginner", correct: 4, total: 5, at: 1000 });
    const raw = exportProgressBackup();

    localStorage.clear();
    const res = importProgressBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.migrated).toBe(false);
      expect(res.progress.levels.beginner?.bestCorrect).toBe(4);
    }
    expect(loadProgress().levels.beginner?.rounds).toBe(1);
  });

  it("migrates a legacy v0 backup without wiping existing data", () => {
    recordAttempt({ level: "beginner", correct: 2, total: 5, at: 500 });
    const legacy = JSON.stringify({ advanced: { correct: 7, total: 10, at: 900 } });

    const res = importProgressBackup(legacy);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.migrated).toBe(true);
      expect(res.progress.levels.advanced?.bestCorrect).toBe(7);
    }
    const backups = Object.keys(localStorage).filter((k) =>
      k.startsWith(`${PROGRESS_KEY}.backup.`),
    );
    expect(backups.length).toBeGreaterThan(0);
  });

  it("rejects corrupt JSON and unsupported future versions without wiping saved progress", () => {
    recordAttempt({ level: "beginner", correct: 5, total: 5, at: 1200 });

    const badJson = importProgressBackup("{not-json");
    expect(badJson).toEqual({ ok: false, reason: "invalid-json" });

    const future = importProgressBackup(JSON.stringify({ version: 99, levels: {} }));
    expect(future).toEqual({ ok: false, reason: "unsupported-version" });

    const badShape = importProgressBackup(JSON.stringify({ hello: "world" }));
    expect(badShape).toEqual({ ok: false, reason: "invalid-shape" });

    expect(loadProgress().levels.beginner?.bestCorrect).toBe(5);
  });

  it("lets the user export and import progress from Home", async () => {
    const catalogue = JSON.parse(
      readFileSync(resolve(process.cwd(), "public/animals.json"), "utf8"),
    ) as Catalogue;
    const createUrl = vi.fn(() => "blob:progress");
    const revokeUrl = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL: createUrl, revokeObjectURL: revokeUrl });

    render(
      <I18nProvider lang="en">
        <Home
          catalogue={catalogue}
          levelId="beginner"
          onQuiz={vi.fn()}
          onLookup={vi.fn()}
          onBrowse={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Export progress" }));
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toContain("Progress backup downloaded.");

    const payload = JSON.stringify({
      version: 1,
      levels: {
        beginner: {
          rounds: 3,
          lastCorrect: 5,
          lastTotal: 5,
          lastAt: 2000,
          bestCorrect: 5,
          bestTotal: 5,
        },
      },
    });
    const file = new File([payload], "progress.json", { type: "application/json" });
    const input = screen.getByLabelText("Import progress") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("Progress backup restored.");
    });
    expect(screen.getByTestId("home-progress")).toBeTruthy();
  });
});
