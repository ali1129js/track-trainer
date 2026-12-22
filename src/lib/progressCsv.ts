import type { SavedProgress } from "./progress";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** RFC-4180 CSV escaping with spreadsheet formula neutralization. */
export function escapeCsvCell(value: string | number): string {
  let s = String(value);
  if (FORMULA_PREFIX.test(s)) {
    s = "'" + s;
  }
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

const TOPICS = ["beginner", "advanced"] as const;

/** Serialize per-topic (level) quiz progress as UTF-8 CSV. */
export function progressToCsv(progress: SavedProgress): string {
  const header = [
    "Topic",
    "Rounds",
    "LastCorrect",
    "LastTotal",
    "BestCorrect",
    "BestTotal",
    "LastPlayed",
  ].join(",");

  const rows = TOPICS.map((topic) => {
    const s = progress.levels[topic];
    if (!s) {
      return [topic, 0, 0, 0, 0, 0, ""].map(escapeCsvCell).join(",");
    }
    const lastPlayed = s.lastAt > 0 ? new Date(s.lastAt).toISOString() : "";
    return [topic, s.rounds, s.lastCorrect, s.lastTotal, s.bestCorrect, s.bestTotal, lastPlayed]
      .map(escapeCsvCell)
      .join(",");
  });

  return [header, ...rows].join("\r\n") + "\r\n";
}
