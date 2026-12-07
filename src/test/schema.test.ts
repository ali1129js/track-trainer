import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { requireLevel, quizForLevel } from "../lib/levels";
import { CatalogueDataError, parseCatalogue } from "../lib/schema";

const raw = JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")) as unknown;

describe("animal catalogue schema", () => {
  it("validates the shipped animals.json", () => {
    const data = parseCatalogue(raw);
    expect(data.animals).toHaveLength(12);
    expect(data.defaultLevel).toBe("beginner");
    expect(data.animals.map((a) => a.id)).toEqual([
      "domestic-dog",
      "red-fox",
      "grey-wolf",
      "domestic-cat",
      "roe-deer",
      "wild-boar",
      "european-badger",
      "european-hare",
      "red-squirrel",
      "eurasian-otter",
      "red-deer",
      "birds",
    ]);
  });

  it("keeps the original seven Advanced questions unchanged, first and in order", () => {
    const data = parseCatalogue(raw);
    const quiz = quizForLevel(data, "advanced").slice(0, 7);
    expect(quizForLevel(data, "advanced")).toHaveLength(12);
    expect(quiz.map((item) => [item.id, item.animalId, item.image, item.choices])).toEqual([
      ["q-fox", "red-fox", "trackPhoto", ["red-fox", "domestic-dog", "domestic-cat", "grey-wolf"]],
      [
        "q-dog",
        "domestic-dog",
        "trackPhoto",
        ["domestic-dog", "red-fox", "grey-wolf", "european-badger"],
      ],
      [
        "q-wolf",
        "grey-wolf",
        "trackPhoto",
        ["grey-wolf", "domestic-dog", "red-fox", "european-badger"],
      ],
      [
        "q-cat",
        "domestic-cat",
        "trackPhoto",
        ["domestic-cat", "red-fox", "domestic-dog", "european-badger"],
      ],
      ["q-roe", "roe-deer", "trackPhoto", ["roe-deer", "wild-boar", "red-fox", "domestic-dog"]],
      [
        "q-boar",
        "wild-boar",
        "trackPhoto",
        ["wild-boar", "roe-deer", "european-badger", "domestic-dog"],
      ],
      [
        "q-badger",
        "european-badger",
        "trackPhoto",
        ["european-badger", "domestic-dog", "red-fox", "grey-wolf"],
      ],
    ]);
    expect(quiz.every((item) => item.choices.length === 4 && !item.hint)).toBe(true);
  });

  it("describes a four-animal Beginner set with short quizzes and hints", () => {
    const data = parseCatalogue(raw);
    const level = requireLevel(data, "beginner");
    expect(level.animalIds).toEqual(["domestic-dog", "domestic-cat", "roe-deer", "wild-boar"]);
    expect(level.introSteps).toHaveLength(3);
    expect(level.quiz).toHaveLength(4);
    expect(level.quiz.every((item) => item.choices.length >= 2 && item.choices.length <= 3)).toBe(
      true,
    );
    expect(level.quiz.every((item) => Boolean(item.hint) && Boolean(item.clue))).toBe(true);
    expect(level.quiz.map((item) => item.animalId).sort()).toEqual([...level.animalIds].sort());
  });

  it("requires every quiz choice and lookalike to be a known animal", () => {
    const bad = structuredClone(raw) as {
      levels: { id: string; quiz: { choices: string[] }[] }[];
    };
    const advanced = bad.levels.find((level) => level.id === "advanced");
    const first = advanced?.quiz[0];
    if (!first) throw new Error("missing quiz item");
    first.choices = ["red-fox", "domestic-dog", "domestic-cat", "unicorn"];
    expect(() => parseCatalogue(bad)).toThrow(CatalogueDataError);
  });

  it("rejects a Beginner question that uses an Advanced animal as a choice", () => {
    const bad = structuredClone(raw) as {
      levels: { id: string; quiz: { choices: string[] }[] }[];
    };
    const beginner = bad.levels.find((level) => level.id === "beginner");
    const first = beginner?.quiz[0];
    if (!first) throw new Error("missing beginner quiz item");
    first.choices = ["domestic-dog", "red-fox"];
    expect(() => parseCatalogue(bad)).toThrow(/out-of-level/);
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
