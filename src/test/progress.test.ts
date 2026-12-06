import { PREFS_KEY, saveTheme } from "../lib/prefs";
import {
  PROGRESS_KEY,
  backupProgress,
  formatProgressLine,
  loadProgress,
  progressForLevel,
  recordAttempt,
} from "../lib/progress";

describe("quiz progress", () => {
  it("starts as a first visit and writes nothing", () => {
    const progress = loadProgress();
    expect(progress).toEqual({ version: 1, levels: {} });
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull();
  });

  it("saves a finished quiz and reads it back", () => {
    const saved = recordAttempt({ level: "beginner", correct: 3, total: 4, at: 1000 });
    expect(saved.levels.beginner).toEqual({
      rounds: 1,
      lastCorrect: 3,
      lastTotal: 4,
      lastAt: 1000,
      bestCorrect: 3,
      bestTotal: 4,
    });
    expect(loadProgress()).toEqual(saved);
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)).toEqual(saved);
  });

  it("updates last score and keeps a better best, without dropping the other level", () => {
    recordAttempt({ level: "beginner", correct: 4, total: 4, at: 1 });
    recordAttempt({ level: "advanced", correct: 5, total: 7, at: 2 });
    recordAttempt({ level: "beginner", correct: 2, total: 4, at: 3 });
    const progress = loadProgress();
    expect(progress.levels.beginner).toEqual({
      rounds: 2,
      lastCorrect: 2,
      lastTotal: 4,
      lastAt: 3,
      bestCorrect: 4,
      bestTotal: 4,
    });
    expect(progress.levels.advanced).toEqual({
      rounds: 1,
      lastCorrect: 5,
      lastTotal: 7,
      lastAt: 2,
      bestCorrect: 5,
      bestTotal: 7,
    });
  });

  it("migrates an older unversioned record and keeps a backup of the raw value", () => {
    const legacy = { beginner: { correct: 3, total: 4, at: 42 } };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(legacy));
    const progress = loadProgress();
    expect(progress).toEqual({
      version: 1,
      levels: {
        beginner: {
          rounds: 1,
          lastCorrect: 3,
          lastTotal: 4,
          lastAt: 42,
          bestCorrect: 3,
          bestTotal: 4,
        },
      },
    });
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)).toEqual(progress);
    const backups = Object.keys(localStorage).filter((key) =>
      key.startsWith(`${PROGRESS_KEY}.backup.`),
    );
    expect(backups.length).toBe(1);
    expect(JSON.parse(localStorage.getItem(backups[0]!)!)).toEqual(legacy);
  });

  it("backs up unreadable data and does not invent a score", () => {
    localStorage.setItem(PROGRESS_KEY, "not-json");
    expect(loadProgress()).toEqual({ version: 1, levels: {} });
    const backups = Object.keys(localStorage).filter((key) =>
      key.startsWith(`${PROGRESS_KEY}.backup.`),
    );
    expect(backups.length).toBe(1);
    expect(localStorage.getItem(backups[0]!)).toBe("not-json");
    expect(localStorage.getItem(PROGRESS_KEY)).toBe("not-json");
  });

  it("does not touch theme prefs when progress is saved or repaired", () => {
    saveTheme("clay");
    const prefs = localStorage.getItem(PREFS_KEY);
    recordAttempt({ level: "beginner", correct: 1, total: 4, at: 9 });
    expect(localStorage.getItem(PREFS_KEY)).toBe(prefs);
    localStorage.setItem(PROGRESS_KEY, "broken");
    loadProgress();
    expect(localStorage.getItem(PREFS_KEY)).toBe(prefs);
  });

  it("formats a short progress line and writes a timestamped backup", () => {
    expect(
      formatProgressLine(
        {
          rounds: 2,
          lastCorrect: 3,
          lastTotal: 4,
          lastAt: 1,
          bestCorrect: 4,
          bestTotal: 4,
        },
        "Beginner",
      ),
    ).toBe("Last Beginner quiz: 3 out of 4. Best: 4 out of 4, in 2 rounds.");
    const key = backupProgress("keep-me", 123);
    expect(key).toBe(`${PROGRESS_KEY}.backup.123`);
    expect(localStorage.getItem(key!)).toBe("keep-me");
    expect(progressForLevel(loadProgress(), "beginner")).toBeUndefined();
  });
});
