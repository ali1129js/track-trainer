import { describe, expect, it } from "vitest";
import type { SavedProgress } from "../lib/progress";
import { escapeCsvCell, progressToCsv } from "../lib/progressCsv";

describe("progressCsv", () => {
  it("escapes special characters and neutralizes spreadsheet formulas", () => {
    expect(escapeCsvCell("beginner")).toBe("beginner");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('x"y')).toBe('"x""y"');
    expect(escapeCsvCell("=1+1")).toBe("'=1+1");
    expect(escapeCsvCell("+cmd")).toBe("'+cmd");
    expect(escapeCsvCell("-cmd")).toBe("'-cmd");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("serializes per-topic progress rows cleanly", () => {
    const ts = Date.UTC(2026, 11, 22, 19, 0, 0);
    const saved: SavedProgress = {
      version: 1,
      levels: {
        beginner: {
          rounds: 3,
          lastCorrect: 4,
          lastTotal: 5,
          lastAt: ts,
          bestCorrect: 5,
          bestTotal: 5,
        },
      },
    };
    const csv = progressToCsv(saved);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("Topic,Rounds,LastCorrect,LastTotal,BestCorrect,BestTotal,LastPlayed");
    expect(lines[1]).toBe(`beginner,3,4,5,5,5,${new Date(ts).toISOString()}`);
    expect(lines[2]).toBe("advanced,0,0,0,0,0,");
  });
});
