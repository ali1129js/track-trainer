import { z } from "zod";
import type { Catalogue, Level, QuizItem } from "../lib/schema";
import { AnimalFormsSchema, LevelIdSchema, parseCatalogue } from "../lib/schema";
import { LangSchema } from "./lang";
import type { Lang } from "./lang";

/**
 * Translated content sits next to animals.json as animals.<lang>.json. It is an overlay: every
 * field is optional, and anything missing falls back to the English text in animals.json.
 * Objects are strict, so a mistyped field name is an error, not a silently ignored line.
 */
const text = z.string().min(1);

const PhotoTextSchema = z.strictObject({ alt: text.optional(), changes: text.optional() });

export const AnimalOverlaySchema = z.strictObject({
  /** The name shown in the UI. Defaults to the germanName in animals.json. */
  name: text.optional(),
  forms: AnimalFormsSchema.optional(),
  presence: text.optional(),
  beginnerSummary: text.optional(),
  toes: z.strictObject({ note: text.optional() }).optional(),
  claws: z.strictObject({ note: text.optional() }).optional(),
  widthCm: z.strictObject({ typical: text.optional() }).optional(),
  gait: z.strictObject({ note: text.optional() }).optional(),
  fieldClues: z.array(text).optional(),
  caution: text.optional(),
  images: z
    .strictObject({
      trackPhoto: PhotoTextSchema.optional(),
      trailPhoto: PhotoTextSchema.optional(),
    })
    .optional(),
});

export const QuizOverlaySchema = z.strictObject({
  prompt: text.optional(),
  why: text.optional(),
  clue: text.optional(),
  hint: text.optional(),
});

export const LevelOverlaySchema = z.strictObject({
  label: text.optional(),
  tagline: text.optional(),
  introSteps: z.array(z.strictObject({ title: text, body: text })).optional(),
  result: z
    .strictObject({ allCorrect: text.optional(), mixed: text.optional(), low: text.optional() })
    .optional(),
  quiz: z.record(z.string(), QuizOverlaySchema).optional(),
});

export const ContentOverlaySchema = z.strictObject({
  lang: LangSchema,
  region: text.optional(),
  measurementNote: text.optional(),
  animals: z.record(z.string(), AnimalOverlaySchema).optional(),
  levels: z.record(z.string(), LevelOverlaySchema).optional(),
});

export type AnimalOverlay = z.infer<typeof AnimalOverlaySchema>;
export type LevelOverlay = z.infer<typeof LevelOverlaySchema>;
export type ContentOverlay = z.infer<typeof ContentOverlaySchema>;

export class ContentOverlayError extends Error {
  constructor(detail: string) {
    super(`Translated content is invalid: ${detail}`);
    this.name = "ContentOverlayError";
  }
}

/** Validate parsed JSON, and check every id in it exists in the English catalogue. */
export function parseOverlay(raw: unknown, base: Catalogue): ContentOverlay {
  const result = ContentOverlaySchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new ContentOverlayError(detail);
  }
  const overlay = result.data;
  const problems: string[] = [];
  const animalIds = new Set(base.animals.map((a) => a.id));
  for (const id of Object.keys(overlay.animals ?? {})) {
    if (!animalIds.has(id)) problems.push(`animals.${id}: unknown animal id`);
  }
  for (const [levelId, level] of Object.entries(overlay.levels ?? {})) {
    const baseLevel = base.levels.find((l) => l.id === levelId);
    if (!LevelIdSchema.safeParse(levelId).success || !baseLevel) {
      problems.push(`levels.${levelId}: unknown level id`);
      continue;
    }
    const quizIds = new Set(baseLevel.quiz.map((q) => q.id));
    for (const quizId of Object.keys(level.quiz ?? {})) {
      if (!quizIds.has(quizId)) problems.push(`levels.${levelId}.quiz.${quizId}: unknown quiz id`);
    }
    if (level.introSteps && level.introSteps.length !== baseLevel.introSteps.length) {
      problems.push(`levels.${levelId}.introSteps: expected ${baseLevel.introSteps.length} steps`);
    }
  }
  for (const [id, animal] of Object.entries(overlay.animals ?? {})) {
    const baseAnimal = base.animals.find((a) => a.id === id);
    if (
      baseAnimal &&
      animal.fieldClues &&
      animal.fieldClues.length !== baseAnimal.fieldClues.length
    ) {
      problems.push(`animals.${id}.fieldClues: expected ${baseAnimal.fieldClues.length} clues`);
    }
  }
  if (problems.length > 0) throw new ContentOverlayError(problems.join("; "));
  return overlay;
}

function mergeLevel(level: Level, overlay: LevelOverlay | undefined): Level {
  if (!overlay) return level;
  const quiz: QuizItem[] = level.quiz.map((item) => {
    const o = overlay.quiz?.[item.id];
    if (!o) return item;
    return {
      ...item,
      prompt: o.prompt ?? item.prompt,
      why: o.why ?? item.why,
      ...(item.clue !== undefined ? { clue: o.clue ?? item.clue } : {}),
      ...(item.hint !== undefined ? { hint: o.hint ?? item.hint } : {}),
    };
  });
  return {
    ...level,
    label: overlay.label ?? level.label,
    tagline: overlay.tagline ?? level.tagline,
    introSteps: level.introSteps.map((step, i) => overlay.introSteps?.[i] ?? step),
    result: {
      allCorrect: overlay.result?.allCorrect ?? level.result.allCorrect,
      mixed: overlay.result?.mixed ?? level.result.mixed,
      low: overlay.result?.low ?? level.result.low,
    },
    quiz,
  };
}

/**
 * Lay the translated text over the English catalogue. The display name becomes the German name in
 * both name slots, so a screen that prints "name (German name)" shows it once. Ids, numbers,
 * scientific names, photo files and licences are never touched.
 */
export function applyOverlay(base: Catalogue, overlay: ContentOverlay): Catalogue {
  const merged: Catalogue = {
    ...base,
    region: overlay.region ?? base.region,
    measurementNote: overlay.measurementNote ?? base.measurementNote,
    animals: base.animals.map((animal) => {
      const o = overlay.animals?.[animal.id];
      const name = o?.name ?? animal.germanName;
      const photo = <K extends "trackPhoto" | "trailPhoto">(key: K) => {
        const image = animal.images[key];
        const t = o?.images?.[key];
        return image
          ? { ...image, alt: t?.alt ?? image.alt, changes: t?.changes ?? image.changes }
          : null;
      };
      return {
        ...animal,
        commonName: name,
        germanName: name,
        ...(o?.forms ? { forms: o.forms } : {}),
        presence: o?.presence ?? animal.presence,
        ...(animal.beginnerSummary !== undefined
          ? { beginnerSummary: o?.beginnerSummary ?? animal.beginnerSummary }
          : {}),
        toes: { ...animal.toes, note: o?.toes?.note ?? animal.toes.note },
        claws: { ...animal.claws, note: o?.claws?.note ?? animal.claws.note },
        widthCm: { ...animal.widthCm, typical: o?.widthCm?.typical ?? animal.widthCm.typical },
        gait: { ...animal.gait, note: o?.gait?.note ?? animal.gait.note },
        fieldClues: o?.fieldClues ?? animal.fieldClues,
        caution: o?.caution ?? animal.caution,
        images: {
          ...animal.images,
          trackPhoto: photo("trackPhoto"),
          trailPhoto: photo("trailPhoto"),
        },
      };
    }),
    levels: base.levels.map((level) => mergeLevel(level, overlay.levels?.[level.id])),
  };
  return parseCatalogue(merged);
}

/**
 * Paths the English file has but the overlay does not translate yet. At run time these simply fall
 * back to English; a test keeps the list empty for the shipped file so nothing is left behind.
 */
export function missingContent(base: Catalogue, overlay: ContentOverlay): string[] {
  const missing: string[] = [];
  const need = (ok: unknown, path: string) => {
    if (!ok) missing.push(path);
  };
  need(overlay.region, "region");
  need(overlay.measurementNote, "measurementNote");
  for (const animal of base.animals) {
    const o = overlay.animals?.[animal.id];
    const p = `animals.${animal.id}`;
    need(o, p);
    if (!o) continue;
    need(o.forms, `${p}.forms`);
    need(o.presence, `${p}.presence`);
    if (animal.beginnerSummary !== undefined) need(o.beginnerSummary, `${p}.beginnerSummary`);
    need(o.toes?.note, `${p}.toes.note`);
    need(o.claws?.note, `${p}.claws.note`);
    need(o.widthCm?.typical, `${p}.widthCm.typical`);
    need(o.gait?.note, `${p}.gait.note`);
    need(o.fieldClues?.length === animal.fieldClues.length, `${p}.fieldClues`);
    need(o.caution, `${p}.caution`);
    for (const key of ["trackPhoto", "trailPhoto"] as const) {
      if (animal.images[key] === null) continue;
      need(o.images?.[key]?.alt, `${p}.images.${key}.alt`);
      need(o.images?.[key]?.changes, `${p}.images.${key}.changes`);
    }
  }
  for (const level of base.levels) {
    const o = overlay.levels?.[level.id];
    const p = `levels.${level.id}`;
    need(o, p);
    if (!o) continue;
    need(o.label, `${p}.label`);
    need(o.tagline, `${p}.tagline`);
    need((o.introSteps?.length ?? 0) === level.introSteps.length, `${p}.introSteps`);
    need(o.result?.allCorrect, `${p}.result.allCorrect`);
    need(o.result?.mixed, `${p}.result.mixed`);
    need(o.result?.low, `${p}.result.low`);
    for (const item of level.quiz) {
      const q = o.quiz?.[item.id];
      need(q?.prompt, `${p}.quiz.${item.id}.prompt`);
      need(q?.why, `${p}.quiz.${item.id}.why`);
      if (item.clue !== undefined) need(q?.clue, `${p}.quiz.${item.id}.clue`);
      if (item.hint !== undefined) need(q?.hint, `${p}.quiz.${item.id}.hint`);
    }
  }
  return missing;
}

/** URL of the overlay file for a language, or null for English (which is animals.json itself). */
export function overlayUrl(lang: Lang, base = import.meta.env.BASE_URL): string | null {
  return lang === "en" ? null : `${base}animals.${lang}.json`;
}

/** Fetch and validate a translated content file. Any failure gives null, so the app falls back to English. */
export async function loadOverlay(
  lang: Lang,
  base: Catalogue,
  fetchFn: typeof fetch = fetch,
): Promise<ContentOverlay | null> {
  const url = overlayUrl(lang);
  if (!url) return null;
  try {
    const res = await fetchFn(url);
    if (!res.ok) return null;
    const overlay = parseOverlay(await res.json(), base);
    return overlay.lang === lang ? overlay : null;
  } catch {
    return null;
  }
}
