import { z } from "zod";
import { ENGLISH } from "../i18n/strings";
import type { WidthBucket } from "./schema";

/**
 * Objects a hiker often carries, with their official sizes in millimetres.
 * Bank card: ISO/IEC 7810 ID-1 (85.60 × 53.98 mm). Euro coins: European Central Bank specifications.
 */
export const REFERENCES = [
  { id: "card-long", label: "Bank card, long side (85.6 mm)", mm: 85.6 },
  { id: "card-short", label: "Bank card, short side (54.0 mm)", mm: 53.98 },
  { id: "coin-5c", label: "5 cent coin (21.25 mm)", mm: 21.25 },
  { id: "coin-1e", label: "1 euro coin (23.25 mm)", mm: 23.25 },
  { id: "coin-2e", label: "2 euro coin (25.75 mm)", mm: 25.75 },
] as const;

export type ReferenceId = (typeof REFERENCES)[number]["id"];

export function referenceMm(id: ReferenceId): number {
  const found = REFERENCES.find((r) => r.id === id);
  if (!found) throw new Error(`unknown reference "${id}"`);
  return found.mm;
}

export interface Point {
  x: number;
  y: number;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Extra uncertainty that no tapping can remove: the camera is rarely square to the ground, and the
 * coin or card may not lie in the same plane as the print. Ten percent either way is a modest guess.
 */
export const PERSPECTIVE_MARGIN = 0.1;
/** How far off one tap or one reading can be, in the same units as the lengths. */
export const DEFAULT_POINT_ERROR = 2;
/** Below this, the reference is too small in the photo for a useful estimate. */
export const MIN_REFERENCE_LENGTH = 30;

/** `code` picks the translated sentence (measure.msg.<code>); `message` is the English text. */
export type EstimateCode = "no-scale" | "no-reference" | "too-small" | "mark-print";

export type Estimate =
  | { kind: "no-scale"; code: EstimateCode; message: string }
  | { kind: "too-small"; code: EstimateCode; message: string }
  | { kind: "estimate"; cm: number; lowCm: number; highCm: number; buckets: WidthBucket[] };

export interface EstimateInput {
  /** Length of the reference object in the photo, in any unit (pixels, screen millimetres…). */
  referenceLength: number | null;
  /** Real size of the reference object in millimetres. */
  referenceMm: number;
  /** Width of the print in the photo, in the same unit as referenceLength. */
  printLength: number | null;
  /** Possible error of each length reading, same unit. */
  pointError?: number;
}

const positive = z.number().finite().positive();

/** Round to one decimal place for display. */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Width buckets that overlap a range, so an estimate near a border offers both. */
export function bucketsForRange(lowCm: number, highCm: number): WidthBucket[] {
  const out: WidthBucket[] = [];
  if (lowCm < 4) out.push("under-4");
  if (highCm >= 4 && lowCm <= 6) out.push("4-to-6");
  if (highCm > 6) out.push("over-6");
  return out;
}

/**
 * Estimate a print width from a photo with a known object in it. Never returns a number without a
 * scale, and always returns a range, because the reading and the camera angle add error.
 */
export function estimateWidth(input: EstimateInput): Estimate {
  const { referenceLength, printLength, referenceMm: mm } = input;
  const err = input.pointError ?? DEFAULT_POINT_ERROR;
  if (referenceLength === null || !positive.safeParse(referenceLength).success) {
    return { kind: "no-scale", code: "no-scale", message: ENGLISH.t("measure.msg.no-scale") };
  }
  if (!positive.safeParse(mm).success) {
    return {
      kind: "no-scale",
      code: "no-reference",
      message: ENGLISH.t("measure.msg.no-reference"),
    };
  }
  if (referenceLength < Math.max(MIN_REFERENCE_LENGTH, err * 10)) {
    return { kind: "too-small", code: "too-small", message: ENGLISH.t("measure.msg.too-small") };
  }
  if (printLength === null || !positive.safeParse(printLength).success) {
    return {
      kind: "no-scale",
      code: "mark-print",
      message: ENGLISH.t("measure.msg.mark-print"),
    };
  }
  const mmPerUnit = mm / referenceLength;
  const cm = (printLength * mmPerUnit) / 10;
  const low =
    ((Math.max(printLength - 2 * err, 0) * mm) / (referenceLength + 2 * err) / 10) *
    (1 - PERSPECTIVE_MARGIN);
  const high =
    (((printLength + 2 * err) * mm) / (referenceLength - 2 * err) / 10) * (1 + PERSPECTIVE_MARGIN);
  const lowCm = round1(low);
  const highCm = round1(high);
  return { kind: "estimate", cm: round1(cm), lowCm, highCm, buckets: bucketsForRange(low, high) };
}

/* ---------- On-screen ruler calibration ---------- */

export const RULER_KEY = "track-trainer.ruler";
export const CARD_MM = 85.6;

export const RulerV1Schema = z.object({
  version: z.literal(1),
  pxPerMm: z.number().finite().min(1).max(20),
});
export type RulerV1 = z.infer<typeof RulerV1Schema>;

export function pxPerMmFromCard(cardPx: number): number {
  return cardPx / CARD_MM;
}

/** Read a saved calibration. Missing or invalid data gives null and is left untouched. */
export function loadRuler(): RulerV1 | null {
  try {
    const raw = localStorage.getItem(RULER_KEY);
    if (raw === null) return null;
    const parsed = RulerV1Schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Save a calibration. If something unreadable is already stored under the key, it is copied to a
 * timestamped backup first, so nothing saved is ever wiped.
 */
export function saveRuler(pxPerMm: number, now: Date = new Date()): RulerV1 | null {
  const next = RulerV1Schema.safeParse({ version: 1, pxPerMm });
  if (!next.success) return null;
  try {
    const existing = localStorage.getItem(RULER_KEY);
    if (existing !== null && loadRuler() === null) {
      localStorage.setItem(`${RULER_KEY}.backup.${now.toISOString()}`, existing);
    }
    localStorage.setItem(RULER_KEY, JSON.stringify(next.data));
    return next.data;
  } catch {
    return null;
  }
}

export interface CarriedMeasurement {
  source: "photo" | "manual";
  cm: number;
  lowCm: number;
  highCm: number;
  buckets: WidthBucket[];
}

export function carriedMeasurement(
  estimate: Estimate,
  source: CarriedMeasurement["source"],
): CarriedMeasurement | null {
  if (estimate.kind !== "estimate") return null;
  return {
    source,
    cm: estimate.cm,
    lowCm: estimate.lowCm,
    highCm: estimate.highCm,
    buckets: [...estimate.buckets],
  };
}

/** Use a bucket only when the whole measured range fits into it. */
export function widthForMeasurement(measurement: CarriedMeasurement): WidthBucket | "unsure" {
  const buckets = measurement.buckets;
  return buckets.length === 1 && buckets[0] ? buckets[0] : "unsure";
}
