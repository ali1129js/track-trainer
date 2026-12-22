import type { Lang } from "../i18n/lang";
import type { SavedProgress } from "./progress";

const TOPICS = ["beginner", "advanced"] as const;

export function escapeMdCell(value: string | number): string {
  return String(value).replaceAll("|", "\\|").replace(/\r?\n/g, " ").trim();
}

export function progressToMarkdown(progress: SavedProgress, lang: Lang): string {
  const isDe = lang === "de";
  const title = isDe ? "# Track Trainer Fortschritt" : "# Track Trainer Progress";
  const header = isDe ? "| Thema | Richtig | Gesehen | % |" : "| Topic | Correct | Seen | % |";
  const labels = isDe
    ? { beginner: "Einsteiger", advanced: "Fortgeschritten" }
    : { beginner: "Beginner", advanced: "Advanced" };

  const rows = TOPICS.map((topic) => {
    const stat = progress.levels[topic];
    const correct = stat?.bestCorrect ?? 0;
    const seen = stat?.bestTotal ?? 0;
    const pct = seen > 0 ? Math.round((correct / seen) * 100) : 0;
    return `| ${escapeMdCell(labels[topic])} | ${correct} | ${seen} | ${pct}% |`;
  });

  return [title, "", header, "| --- | ---: | ---: | ---: |", ...rows, ""].join("\n");
}

export async function copyProgressMarkdown(markdown: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(markdown);
    return true;
  } catch {
    return false;
  }
}
