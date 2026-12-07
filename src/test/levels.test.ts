import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  animalsForLevel,
  defaultLevelId,
  isAnimalInLevel,
  quizForLevel,
  requireLevel,
  scopedCatalogue,
} from "../lib/levels";
import { narrowCatalogue, EMPTY_CLUES } from "../lib/lookup";
import { parseCatalogue } from "../lib/schema";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));

describe("level helpers", () => {
  it("defaults to Beginner and lists only the four starter animals", () => {
    expect(defaultLevelId(catalogue)).toBe("beginner");
    expect(animalsForLevel(catalogue, "beginner").map((animal) => animal.id)).toEqual([
      "domestic-dog",
      "domestic-cat",
      "roe-deer",
      "wild-boar",
    ]);
    expect(isAnimalInLevel(catalogue, "beginner", "red-fox")).toBe(false);
    expect(isAnimalInLevel(catalogue, "advanced", "red-fox")).toBe(true);
  });

  it("keeps Advanced at the full set of twelve", () => {
    expect(animalsForLevel(catalogue, "advanced")).toHaveLength(12);
    expect(quizForLevel(catalogue, "advanced")).toHaveLength(12);
    expect(requireLevel(catalogue, "advanced").introSteps).toEqual([]);
  });

  it("scopes lookup so Beginner never returns fox, wolf or badger", () => {
    const scoped = scopedCatalogue(catalogue, "beginner");
    const open = narrowCatalogue(scoped, EMPTY_CLUES);
    expect(open.candidates.map((row) => row.animal.id)).toEqual([
      "domestic-dog",
      "domestic-cat",
      "roe-deer",
      "wild-boar",
    ]);
    const hooves = narrowCatalogue(scoped, { ...EMPTY_CLUES, kind: "hoof" });
    expect(hooves.candidates.map((row) => row.animal.id)).toEqual(["roe-deer", "wild-boar"]);
    expect(hooves.excluded.map((row) => row.animal.id)).toEqual(["domestic-cat", "domestic-dog"]);
  });
});
