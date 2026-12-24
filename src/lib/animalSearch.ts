import type { Animal } from "./schema";

/** The name fields a search can match. */
export type SearchableAnimal = Pick<Animal, "id" | "commonName" | "germanName" | "scientificName">;

/**
 * Lower-cases, trims and strips accents, so "eichhornchen", "Eichhörnchen" and " EICHHÖRNCHEN "
 * all compare equal. German umlauts lose their dots; "ß" is kept as is.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * True when every word of the query appears in one of the animal's names: English common name,
 * German name, or scientific name. An empty query matches everything.
 */
export function animalMatchesQuery(
  animal: SearchableAnimal,
  query: string,
  extraNames: readonly string[] = [],
): boolean {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [animal.commonName, animal.germanName, animal.scientificName, ...extraNames]
    .map(normalizeSearch)
    .join(" ");
  return words.every((word) => haystack.includes(word));
}

/**
 * Filters animals by query. `extraNamesById` can add names that are not on the animal itself,
 * for example the English names while the German overlay is showing.
 */
export function filterAnimalsByQuery<T extends SearchableAnimal>(
  animals: readonly T[],
  query: string,
  extraNamesById?: ReadonlyMap<string, readonly string[]>,
): T[] {
  return animals.filter((animal) =>
    animalMatchesQuery(animal, query, extraNamesById?.get(animal.id) ?? []),
  );
}
