import type { Catalogue, QuizItem } from "./schema";

export interface QuizAnswer {
  questionId: string;
  choiceId: string;
}

export interface QuestionScore {
  questionId: string;
  correctId: string;
  choiceId: string;
  correct: boolean;
}

export interface QuizScore {
  correct: number;
  total: number;
  answers: QuestionScore[];
}

export function isCorrectChoice(item: QuizItem, choiceId: string): boolean {
  return choiceId === item.animalId;
}

/** Score a finished (or in-progress) quiz against the catalogue items. Unknown ids are ignored. */
export function scoreQuiz(catalogue: Catalogue, answers: readonly QuizAnswer[]): QuizScore {
  const byId = new Map(catalogue.quiz.map((item) => [item.id, item]));
  const scored: QuestionScore[] = [];
  for (const answer of answers) {
    const item = byId.get(answer.questionId);
    if (!item) continue;
    scored.push({
      questionId: item.id,
      correctId: item.animalId,
      choiceId: answer.choiceId,
      correct: isCorrectChoice(item, answer.choiceId),
    });
  }
  return {
    correct: scored.filter((s) => s.correct).length,
    total: scored.length,
    answers: scored,
  };
}

/** Stable shuffle so screenshots and tests can pass a seed. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleCopy<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a === undefined || b === undefined) continue;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

export const GAIT_LABELS: Readonly<Record<string, string>> = {
  "straight-line": "Straight line",
  pairs: "Staggered pairs",
  "groups-of-4": "Groups of 4",
};

export const CLAW_LABELS: Readonly<Record<string, string>> = {
  usually: "Claw marks usually show",
  rarely: "Claw marks rarely show",
  hooves: "Hooves, not clawed pads",
};
