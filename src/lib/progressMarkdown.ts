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

/** TT-26: file name of the downloaded progress Markdown. */
export const PROGRESS_MARKDOWN_FILENAME = "track-trainer-progress.md";

/** TT-26: saves the progress Markdown (same text as Copy as Markdown) as track-trainer-progress.md. */
export function downloadProgressMarkdown(markdown: string): void {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = PROGRESS_MARKDOWN_FILENAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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
