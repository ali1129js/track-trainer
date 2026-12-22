import { z } from "zod";
import { ENGLISH } from "../i18n/strings";
import type { I18n } from "../i18n/strings";
import { LevelIdSchema } from "./schema";
import type { LevelId } from "./schema";

export const PROGRESS_STORAGE_VERSION = 1;
export const PROGRESS_KEY = "track-trainer.progress";

export const LevelSummarySchema = z.object({
  rounds: z.number().int().nonnegative(),
  lastCorrect: z.number().int().nonnegative(),
  lastTotal: z.number().int().positive(),
  lastAt: z.number().int().nonnegative(),
  bestCorrect: z.number().int().nonnegative(),
  bestTotal: z.number().int().positive(),
});

export const ProgressV1Schema = z.object({
  version: z.literal(1),
  levels: z.object({
    beginner: LevelSummarySchema.optional(),
    advanced: LevelSummarySchema.optional(),
  }),
});

export type LevelSummary = z.infer<typeof LevelSummarySchema>;
export type SavedProgress = z.infer<typeof ProgressV1Schema>;

export const AttemptSchema = z.object({
  level: LevelIdSchema,
  correct: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  at: z.number().int().nonnegative().optional(),
});

export type QuizAttempt = z.infer<typeof AttemptSchema>;

/** Older unversioned shape: one last score per level, no rounds or best. */
const LegacyScoreSchema = z.object({
  correct: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  at: z.number().int().nonnegative().optional(),
});

const LegacyProgressSchema = z
  .object({
    version: z.literal(0).optional(),
    beginner: LegacyScoreSchema.optional(),
    advanced: LegacyScoreSchema.optional(),
  })
  .refine((value) => value.beginner !== undefined || value.advanced !== undefined, {
    message: "legacy progress needs at least one level",
  });

function isBetter(
  candidate: { correct: number; total: number },
  current: { correct: number; total: number },
): boolean {
  const nextRatio = candidate.correct / candidate.total;
  const currentRatio = current.correct / current.total;
  if (nextRatio !== currentRatio) return nextRatio > currentRatio;
  return candidate.correct > current.correct;
}

function summaryFromAttempt(attempt: QuizAttempt): LevelSummary {
  return {
    rounds: 1,
    lastCorrect: attempt.correct,
    lastTotal: attempt.total,
    lastAt: attempt.at ?? 0,
    bestCorrect: attempt.correct,
    bestTotal: attempt.total,
  };
}

function attemptFromLegacy(level: LevelId, score: z.infer<typeof LegacyScoreSchema>): QuizAttempt {
  if (score.at === undefined) {
    return { level, correct: score.correct, total: score.total };
  }
  return { level, correct: score.correct, total: score.total, at: score.at };
}

function fromLegacy(legacy: z.infer<typeof LegacyProgressSchema>): SavedProgress {
  const levels: SavedProgress["levels"] = {};
  if (legacy.beginner)
    levels.beginner = summaryFromAttempt(attemptFromLegacy("beginner", legacy.beginner));
  if (legacy.advanced)
    levels.advanced = summaryFromAttempt(attemptFromLegacy("advanced", legacy.advanced));
  return { version: PROGRESS_STORAGE_VERSION, levels };
}

/** Keep unreadable data under a timestamped backup key. Never delete the original. */
export function backupProgress(raw: string, stamp = Date.now()): string | null {
  const key = `${PROGRESS_KEY}.backup.${stamp}`;
  try {
    localStorage.setItem(key, raw);
    return key;
  } catch {
    return null;
  }
}

function writeProgressBlob(progress: SavedProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Storage can be blocked (private mode); the record then only lasts for this visit.
  }
}

function salvage(raw: unknown): SavedProgress | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const levelsRaw =
    rec.levels !== null && typeof rec.levels === "object" && !Array.isArray(rec.levels)
      ? (rec.levels as Record<string, unknown>)
      : rec;
  const levels: SavedProgress["levels"] = {};
  const beginner = LevelSummarySchema.safeParse(levelsRaw.beginner);
  const advanced = LevelSummarySchema.safeParse(levelsRaw.advanced);
  if (beginner.success) levels.beginner = beginner.data;
  if (advanced.success) levels.advanced = advanced.data;
  if (!levels.beginner && !levels.advanced) {
    const legacy = LegacyProgressSchema.safeParse(raw);
    if (legacy.success) return fromLegacy(legacy.data);
    return null;
  }
  return { version: PROGRESS_STORAGE_VERSION, levels };
}

/**
 * Load saved quiz progress. A valid v1 blob is returned as-is with no write.
 * An older readable record is migrated into v1 (the raw value is copied to a
 * backup key first). Broken data is also backed up; nothing already saved is wiped.
 * A first visit returns an empty record and writes nothing.
 */
export function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw === null) return { version: PROGRESS_STORAGE_VERSION, levels: {} };
    try {
      const parsed = ProgressV1Schema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
      backupProgress(raw);
      const recovered = salvage(JSON.parse(raw));
      if (recovered) {
        writeProgressBlob(recovered);
        return recovered;
      }
    } catch {
      backupProgress(raw);
    }
  } catch {
    // unreadable storage
  }
  return { version: PROGRESS_STORAGE_VERSION, levels: {} };
}

export function progressForLevel(
  progress: SavedProgress,
  level: LevelId,
): LevelSummary | undefined {
  return progress.levels[level];
}

export function recordAttempt(attempt: QuizAttempt): SavedProgress {
  const current = loadProgress();
  const previous = current.levels[attempt.level];
  const nextSummary = previous
    ? {
        rounds: previous.rounds + 1,
        lastCorrect: attempt.correct,
        lastTotal: attempt.total,
        lastAt: attempt.at ?? Date.now(),
        bestCorrect: isBetter(attempt, {
          correct: previous.bestCorrect,
          total: previous.bestTotal,
        })
          ? attempt.correct
          : previous.bestCorrect,
        bestTotal: isBetter(attempt, {
          correct: previous.bestCorrect,
          total: previous.bestTotal,
        })
          ? attempt.total
          : previous.bestTotal,
      }
    : summaryFromAttempt({ ...attempt, at: attempt.at ?? Date.now() });
  const next: SavedProgress = {
    version: PROGRESS_STORAGE_VERSION,
    levels: { ...current.levels, [attempt.level]: nextSummary },
  };
  writeProgressBlob(next);
  return next;
}

export function formatProgressLine(
  summary: LevelSummary,
  levelLabel: string,
  i18n: I18n = ENGLISH,
): string {
  return i18n.t("progress.line", {
    level: levelLabel,
    lastCorrect: summary.lastCorrect,
    lastTotal: summary.lastTotal,
    bestCorrect: summary.bestCorrect,
    bestTotal: summary.bestTotal,
    rounds: i18n.tn("progress.rounds", summary.rounds),
  });
}

export type ProgressBackupResult =
  | { ok: true; progress: SavedProgress; migrated: boolean }
  | { ok: false; reason: "invalid-json" | "unsupported-version" | "invalid-shape" };

export function exportProgressBackup(progress: SavedProgress = loadProgress()): string {
  return JSON.stringify(
    {
      version: PROGRESS_STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      levels: progress.levels,
    },
    null,
    2,
  );
}

export function parseProgressBackup(raw: string): ProgressBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "invalid-shape" };
  }
  const rec = parsed as Record<string, unknown>;
  if (typeof rec.version === "number" && rec.version > PROGRESS_STORAGE_VERSION) {
    return { ok: false, reason: "unsupported-version" };
  }
  const v1 = ProgressV1Schema.safeParse(parsed);
  if (v1.success) {
    return { ok: true, progress: v1.data, migrated: false };
  }
  const legacy = LegacyProgressSchema.safeParse(parsed);
  if (legacy.success) {
    return { ok: true, progress: fromLegacy(legacy.data), migrated: true };
  }
  return { ok: false, reason: "invalid-shape" };
}

export function importProgressBackup(raw: string): ProgressBackupResult {
  const result = parseProgressBackup(raw);
  if (!result.ok) return result;
  try {
    const existing = localStorage.getItem(PROGRESS_KEY);
    if (existing) backupProgress(existing);
  } catch {
    // Ignore storage read errors in restricted environments.
  }
  writeProgressBlob(result.progress);
  return result;
}
