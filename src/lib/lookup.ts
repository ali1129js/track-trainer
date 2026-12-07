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
export function footWord(animal: Animal): string {
  return animal.id === "birds" ? "bird feet" : "a paw";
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

/** Score one animal against the hiker's field notes. Unsure and blank clues are skipped. */
export function matchAnimal(animal: Animal, clues: LookupClues): ClueMatch {
  const reasons: string[] = [];
  const mismatches: string[] = [];
  let matched = 0;
  let possible = 0;

  if (clues.toes !== null && clues.toes !== "unsure") {
    possible += 1;
    if (animal.toes.lookup.includes(clues.toes)) {
      matched += 1;
      reasons.push(
        clues.toes === 4 && animal.toes.lookup.includes(2)
          ? `You counted ${clues.toes} marks, which can happen when a ${animal.commonName.toLowerCase()} shows dewclaws as well as the two main hooves.`
          : `You counted ${clues.toes} toe or hoof marks, which fits ${animal.commonName.toLowerCase()}.`,
      );
    } else {
      mismatches.push(
        `${animal.commonName} typically shows ${animal.toes.lookup.join(" or ")} marks, not ${clues.toes}.`,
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
          ? `Claw marks fit ${animal.commonName.toLowerCase()}.`
          : animal.claws.visible === "hooves"
            ? `${animal.commonName} leaves hooves, not clawed pads.`
            : `Missing claw marks fit ${animal.commonName.toLowerCase()}, which usually retracts its claws.`,
      );
    } else {
      mismatches.push(animal.claws.note);
    }
  }

  if (clues.width !== null && clues.width !== "unsure") {
    possible += 1;
    if (animal.widthCm.buckets.includes(clues.width)) {
      matched += 1;
      reasons.push(
        `A print in the ${widthLabel(clues.width).toLowerCase()} range can be ${animal.commonName.toLowerCase()}.`,
      );
    } else {
      mismatches.push(
        `${animal.commonName} is typically ${animal.widthCm.min}–${animal.widthCm.max} cm, which is not ${widthLabel(clues.width).toLowerCase()}.`,
      );
    }
  }

  if (clues.gait !== null && clues.gait !== "unsure") {
    possible += 1;
    const gaits = new Set([animal.gait.typical, ...animal.gait.also]);
    if (gaits.has(clues.gait)) {
      matched += 1;
      reasons.push(
        clues.gait === animal.gait.typical
          ? `A ${gaitLabel(clues.gait).toLowerCase()} trail is typical for ${animal.commonName.toLowerCase()}.`
          : `${animal.commonName} can also leave a ${gaitLabel(clues.gait).toLowerCase()} trail.`,
      );
    } else {
      mismatches.push(
        `${animal.commonName} more often leaves a ${gaitLabel(animal.gait.typical).toLowerCase()} trail.`,
      );
    }
  }

  if (clues.kind !== null && clues.kind !== "unsure") {
    possible += 1;
    const hoofed = isHoofed(animal);
    if ((clues.kind === "hoof" && hoofed) || (clues.kind === "paw" && !hoofed)) {
      matched += 1;
      reasons.push(
        clues.kind === "hoof"
          ? `${animal.commonName} leaves hooves, not a paw.`
          : `${animal.commonName} leaves ${footWord(animal)}, not hooves.`,
      );
    } else {
      mismatches.push(
        clues.kind === "hoof"
          ? `${animal.commonName} leaves ${footWord(animal)}, not hooves.`
          : `${animal.commonName} leaves hooves, not a paw.`,
      );
    }
  }

  return { animal, matched, possible, reasons, mismatches };
}

export function widthLabel(bucket: WidthBucket): string {
  if (bucket === "under-4") return "Under 4 cm";
  if (bucket === "4-to-6") return "4 to 6 cm";
  return "Over 6 cm";
}

export function gaitLabel(gait: GaitPattern): string {
  if (gait === "straight-line") return "Straight line";
  if (gait === "pairs") return "Staggered pairs";
  return "Groups of 4";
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
export function narrowCatalogue(catalogue: Catalogue, clues: LookupClues): LookupResult {
  const all = catalogue.animals.map((animal) => matchAnimal(animal, clues));
  const asked = all[0]?.possible ?? 0;
  if (!hasAnswer(clues)) {
    return { candidates: all, excluded: [], asked: 0 };
  }
  const candidates = all
    .filter((row) => row.mismatches.length === 0)
    .sort(
      (a, b) => b.matched - a.matched || a.animal.commonName.localeCompare(b.animal.commonName),
    );
  const excluded = all
    .filter((row) => row.mismatches.length > 0)
    .sort(
      (a, b) => b.matched - a.matched || a.animal.commonName.localeCompare(b.animal.commonName),
    );
  return { candidates, excluded, asked };
}
