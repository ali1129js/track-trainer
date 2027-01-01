import type { CarriedMeasurement } from "./measure";
import { ENGLISH } from "../i18n/strings";
import type { I18n } from "../i18n/strings";
import type { Animal, Catalogue, GaitPattern, WidthBucket } from "./schema";

export const TOE_OPTIONS = [2, 4, 5] as const;
export type ToeCount = (typeof TOE_OPTIONS)[number];

export type ClawAnswer = "yes" | "no" | "unsure";
export type Unsure = "unsure";
export type PrintKind = "hoof" | "paw";

export interface LookupClues {
  toes: ToeCount | Unsure | null;
  claws: ClawAnswer | null;
  width: WidthBucket | Unsure | null;
  gait: GaitPattern | Unsure | null;
  kind: PrintKind | Unsure | null;
  /** TT-33: the measurement carried into this lookup, kept only in memory. */
  measurement?: CarriedMeasurement;
}

export const EMPTY_CLUES: LookupClues = {
  toes: null,
  claws: null,
  width: null,
  gait: null,
  kind: null,
};

export const BEGINNER_TOE_OPTIONS = [2, 4] as const;

/** Words for a non-hoofed foot: birds have feet with toe lines, mammals have paws. */
export function footWord(animal: Animal, i18n: I18n = ENGLISH): string {
  return i18n.t(animal.id === "birds" ? "match.foot.bird" : "match.foot.paw");
}

export function isHoofed(animal: Animal): boolean {
  return animal.claws.visible === "hooves";
}

export interface ClueMatch {
  animal: Animal;
  matched: number;
  possible: number;
  reasons: string[];
  mismatches: string[];
}

function clawsMatch(animal: Animal, answer: ClawAnswer): boolean | null {
  if (answer === "unsure") return null;
  if (animal.claws.visible === "usually") return answer === "yes";
  if (animal.claws.visible === "rarely") return answer === "no";
  // Hooves: no clawed-pad marks. Dewclaws on a boar are not "claw marks" in the quiz sense.
  return answer === "no";
}

function answered(value: LookupClues[keyof LookupClues]): boolean {
  return value !== null && value !== "unsure";
}

/**
 * Score one animal against the hiker's field notes. Unsure and blank clues are skipped.
 * The reasons are sentences from the language files, so they read well in each language.
 */
export function matchAnimal(animal: Animal, clues: LookupClues, i18n: I18n = ENGLISH): ClueMatch {
  const reasons: string[] = [];
  const mismatches: string[] = [];
  const { t } = i18n;
  const words = i18n.animal(animal);
  let matched = 0;
  let possible = 0;

  if (clues.toes !== null && clues.toes !== "unsure") {
    possible += 1;
    if (animal.toes.lookup.includes(clues.toes)) {
      matched += 1;
      reasons.push(
        clues.toes === 4 && animal.toes.lookup.includes(2)
          ? t("match.toes.fitDewclaws", { ...words, n: clues.toes })
          : t("match.toes.fit", { ...words, n: clues.toes }),
      );
    } else {
      mismatches.push(
        t("match.toes.miss", {
          ...words,
          n: clues.toes,
          list: animal.toes.lookup.join(` ${t("common.or")} `),
        }),
      );
    }
  }

  if (clues.claws !== null && clues.claws !== "unsure") {
    possible += 1;
    const ok = clawsMatch(animal, clues.claws);
    if (ok) {
      matched += 1;
      reasons.push(
        clues.claws === "yes"
          ? t("match.claws.fitYes", words)
          : animal.claws.visible === "hooves"
            ? t("match.claws.fitHooves", words)
            : t("match.claws.fitNo", words),
      );
    } else {
      mismatches.push(animal.claws.note);
    }
  }

  if (clues.width !== null && clues.width !== "unsure") {
    possible += 1;
    const label = widthLabel(clues.width, i18n);
    const range = { range: label, rangeInline: label.toLocaleLowerCase(i18n.lang) };
    if (animal.widthCm.buckets.includes(clues.width)) {
      matched += 1;
      reasons.push(t("match.width.fit", { ...words, ...range }));
    } else {
      mismatches.push(
        t("match.width.miss", {
          ...words,
          ...range,
          min: animal.widthCm.min,
          max: animal.widthCm.max,
        }),
      );
    }
  }

  if (clues.gait !== null && clues.gait !== "unsure") {
    possible += 1;
    const gaits = new Set([animal.gait.typical, ...animal.gait.also]);
    const gaitVars = (g: GaitPattern) => ({
      gait: gaitLabel(g, i18n),
      gaitInline: t(`gait.${g}.inline`),
    });
    if (gaits.has(clues.gait)) {
      matched += 1;
      reasons.push(
        clues.gait === animal.gait.typical
          ? t("match.gait.typical", { ...words, ...gaitVars(clues.gait) })
          : t("match.gait.also", { ...words, ...gaitVars(clues.gait) }),
      );
    } else {
      mismatches.push(t("match.gait.miss", { ...words, ...gaitVars(animal.gait.typical) }));
    }
  }

  if (clues.kind !== null && clues.kind !== "unsure") {
    possible += 1;
    const hoofed = isHoofed(animal);
    const vars = { ...words, foot: footWord(animal, i18n) };
    if ((clues.kind === "hoof" && hoofed) || (clues.kind === "paw" && !hoofed)) {
      matched += 1;
      reasons.push(
        clues.kind === "hoof" ? t("match.kind.hoofFit", vars) : t("match.kind.pawFit", vars),
      );
    } else {
      mismatches.push(
        clues.kind === "hoof" ? t("match.kind.hoofMiss", vars) : t("match.kind.pawMiss", vars),
      );
    }
  }

  return { animal, matched, possible, reasons, mismatches };
}

export function widthLabel(bucket: WidthBucket, i18n: I18n = ENGLISH): string {
  return i18n.t(`width.${bucket}`);
}

export function gaitLabel(gait: GaitPattern, i18n: I18n = ENGLISH): string {
  return i18n.t(`gait.${gait}`);
}

export interface LookupResult {
  candidates: ClueMatch[];
  excluded: ClueMatch[];
  asked: number;
}

function hasAnswer(clues: LookupClues): boolean {
  return (
    answered(clues.toes) ||
    answered(clues.claws) ||
    answered(clues.width) ||
    answered(clues.gait) ||
    answered(clues.kind)
  );
}

/** Animals with no mismatch stay in; others drop out. Order: more matching clues first. */
export function narrowCatalogue(
  catalogue: Catalogue,
  clues: LookupClues,
  i18n: I18n = ENGLISH,
): LookupResult {
  const all = catalogue.animals.map((animal) => matchAnimal(animal, clues, i18n));
  const asked = all[0]?.possible ?? 0;
  if (!hasAnswer(clues)) {
    return { candidates: all, excluded: [], asked: 0 };
  }
  const candidates = all
    .filter((row) => row.mismatches.length === 0)
    .sort(
      (a, b) =>
        b.matched - a.matched || a.animal.commonName.localeCompare(b.animal.commonName, i18n.lang),
    );
  const excluded = all
    .filter((row) => row.mismatches.length > 0)
    .sort(
      (a, b) =>
        b.matched - a.matched || a.animal.commonName.localeCompare(b.animal.commonName, i18n.lang),
    );
  return { candidates, excluded, asked };
}
