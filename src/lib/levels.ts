import type { Animal, Catalogue, Level, LevelId, QuizItem } from "./schema";
import { CatalogueDataError } from "./schema";

export function findLevel(catalogue: Catalogue, id: string): Level | undefined {
  return catalogue.levels.find((level) => level.id === id);
}

export function requireLevel(catalogue: Catalogue, id: string): Level {
  const level = findLevel(catalogue, id);
  if (!level) throw new CatalogueDataError(`unknown level id "${id}"`);
  return level;
}

export function defaultLevelId(catalogue: Catalogue): LevelId {
  return catalogue.defaultLevel;
}

export function animalsForLevel(catalogue: Catalogue, id: string): Animal[] {
  const level = requireLevel(catalogue, id);
  const allowed = new Set(level.animalIds);
  return catalogue.animals.filter((animal) => allowed.has(animal.id));
}

export function quizForLevel(catalogue: Catalogue, id: string): QuizItem[] {
  return requireLevel(catalogue, id).quiz;
}

export function isAnimalInLevel(catalogue: Catalogue, id: string, animalId: string): boolean {
  return requireLevel(catalogue, id).animalIds.includes(animalId);
}

/** A catalogue view whose animal list is limited to one level. Lookup and cards can share it. */
export function scopedCatalogue(catalogue: Catalogue, id: string): Catalogue {
  return { ...catalogue, animals: animalsForLevel(catalogue, id) };
}
