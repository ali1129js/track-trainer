import type { Lang } from "../i18n/lang";

export interface QuizResultMissedLine {
  /** Name of the animal the print belonged to, in the current language. */
  animalName: string;
  /** Name of the picked animal, when it differs from the correct one. */
  pickedName?: string | null;
}

export interface QuizResultTextInput {
  levelLabel: string;
  correct: number;
  total: number;
  /** The result sentence shown on the result screen. */
  resultSentence: string;
  missed: readonly QuizResultMissedLine[];
}

/**
 * TT-27: plain text of the quiz result for "Copy result": level label, score as correct of
 * total, the result sentence and the missed prints, in the current language.
 */
export function formatQuizResultText(input: QuizResultTextInput, lang: Lang): string {
  const isDe = lang === "de";
  const score = isDe
    ? `${input.correct} von ${input.total} richtig.`
    : `${input.correct} out of ${input.total} right.`;
  const lines = [input.levelLabel, score, input.resultSentence, ""];
  if (input.missed.length === 0) {
    lines.push(isDe ? "Diesmal keine verpassten Abdrücke." : "No missed prints this round.");
  } else {
    lines.push(isDe ? "Verpasste Abdrücke:" : "Missed prints:");
    for (const entry of input.missed) {
      const picked =
        entry.pickedName && entry.pickedName !== entry.animalName
          ? isDe
            ? ` (du hast ${entry.pickedName} gewählt)`
            : ` (you picked ${entry.pickedName})`
          : "";
      lines.push(`- ${entry.animalName}${picked}`);
    }
  }
  return lines.join("\n");
}

/** Copies text to the clipboard; false when the clipboard is missing or refuses. */
export async function copyQuizResultText(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * TT-28: Markdown version of the same quiz result "Copy result" copies: the level label as a
 * heading, the score, the result sentence and the missed prints, in the current language.
 */
export function quizResultToMarkdown(input: QuizResultTextInput, lang: Lang): string {
  const lines = formatQuizResultText(input, lang).split("\n");
  lines[0] = `# ${input.levelLabel}`;
  return `${lines.join("\n")}\n`;
}

/** TT-28: file name of the downloaded quiz result Markdown. */
export const QUIZ_RESULT_MARKDOWN_FILENAME = "track-trainer-quiz-result.md";

/** TT-28: saves the quiz result Markdown as track-trainer-quiz-result.md. */
export function downloadQuizResultMarkdown(markdown: string): void {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = QUIZ_RESULT_MARKDOWN_FILENAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
