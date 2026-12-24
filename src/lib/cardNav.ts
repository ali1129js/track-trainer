import { animalsForLevel } from "./levels";
import type { Catalogue, LevelId } from "./schema";

/**
 * TT-25: the animals before and after `animalId` in the level's list order (the order AnimalList
 * shows), wrapping from the last animal to the first and back. Null when the animal is not in the
 * level or the level has fewer than two animals.
 */
export function neighbouringAnimals(
  catalogue: Catalogue,
  levelId: LevelId,
  animalId: string,
): { previous: string; next: string } | null {
  const ids = animalsForLevel(catalogue, levelId).map((a) => a.id);
  const index = ids.indexOf(animalId);
  if (index < 0 || ids.length < 2) return null;
  const previous = ids[(index - 1 + ids.length) % ids.length];
  const next = ids[(index + 1) % ids.length];
  if (previous === undefined || next === undefined) return null;
  return { previous, next };
}
