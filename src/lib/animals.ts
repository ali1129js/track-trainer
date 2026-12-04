import type { Animal, Catalogue, LicensedImage } from "./schema";
import { CatalogueDataError, parseCatalogue } from "./schema";

/** Load the versioned data file at runtime (served from /animals.json). */
export async function loadCatalogue(
  url = `${import.meta.env.BASE_URL}animals.json`,
): Promise<Catalogue> {
  const res = await fetch(url);
  if (!res.ok) throw new CatalogueDataError(`could not load ${url} (HTTP ${res.status})`);
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new CatalogueDataError(`${url} is not valid JSON`);
  }
  return parseCatalogue(raw);
}

export function findAnimal(catalogue: Catalogue, id: string): Animal | undefined {
  return catalogue.animals.find((animal) => animal.id === id);
}

export function requireAnimal(catalogue: Catalogue, id: string): Animal {
  const animal = findAnimal(catalogue, id);
  if (!animal) throw new CatalogueDataError(`unknown animal id "${id}"`);
  return animal;
}

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  if (base.endsWith("/") && path.startsWith("/")) return `${base}${path.slice(1)}`;
  if (!base.endsWith("/") && !path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}

export function quizImage(animal: Animal, key: "trackPhoto" | "trailPhoto"): LicensedImage | null {
  return animal.images[key];
}
