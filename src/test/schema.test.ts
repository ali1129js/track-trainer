import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CatalogueDataError, parseCatalogue } from "../lib/schema";

const raw = JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")) as unknown;

describe("animal catalogue schema", () => {
  it("validates the shipped animals.json", () => {
    const data = parseCatalogue(raw);
    expect(data.animals).toHaveLength(7);
    expect(data.quiz).toHaveLength(7);
    expect(data.animals.map((a) => a.id)).toEqual([
      "domestic-dog",
      "red-fox",
      "grey-wolf",
      "domestic-cat",
      "roe-deer",
      "wild-boar",
      "european-badger",
    ]);
  });

  it("requires every quiz choice and lookalike to be a known animal", () => {
    const bad = structuredClone(raw) as { quiz: { choices: string[] }[] };
    const first = bad.quiz[0];
    if (!first) throw new Error("missing quiz item");
    first.choices = ["red-fox", "domestic-dog", "domestic-cat", "unicorn"];
    expect(() => parseCatalogue(bad)).toThrow(CatalogueDataError);
  });

  it("rejects a width range that is inverted", () => {
    const bad = structuredClone(raw) as {
      animals: { widthCm: { min: number; max: number } }[];
    };
    const fox = bad.animals[1];
    if (!fox) throw new Error("missing fox");
    fox.widthCm.min = 9;
    fox.widthCm.max = 3;
    expect(() => parseCatalogue(bad)).toThrow(/width max/);
  });

  it("requires a license, author and source URL on every photo", () => {
    const data = parseCatalogue(raw);
    for (const animal of data.animals) {
      const photos = [animal.images.trackPhoto, animal.images.trailPhoto].filter(
        (photo) => photo !== null,
      );
      expect(photos.length).toBeGreaterThan(0);
      for (const photo of photos) {
        expect(photo.author.length).toBeGreaterThan(0);
        expect(photo.license.length).toBeGreaterThan(0);
        expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
        expect(photo.licenseUrl).toMatch(/^https:\/\//);
      }
    }
  });
});
