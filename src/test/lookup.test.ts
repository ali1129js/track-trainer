import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { EMPTY_CLUES, narrowCatalogue } from "../lib/lookup";
import { parseCatalogue } from "../lib/schema";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));

describe("lookup narrowing", () => {
  it("shows every animal before any clue is given", () => {
    const result = narrowCatalogue(catalogue, EMPTY_CLUES);
    expect(result.candidates).toHaveLength(12);
    expect(result.excluded).toHaveLength(0);
    expect(result.asked).toBe(0);
  });

  it("keeps only five-toed animals when the hiker counts five toes", () => {
    const result = narrowCatalogue(catalogue, { ...EMPTY_CLUES, toes: 5 });
    expect(result.candidates.map((row) => row.animal.id)).toEqual([
      "eurasian-otter",
      "european-badger",
      "red-squirrel",
    ]);
    expect(result.excluded.length).toBe(9);
  });

  it("keeps wild boar when the hiker counts either 2 or 4 marks", () => {
    const two = narrowCatalogue(catalogue, { ...EMPTY_CLUES, toes: 2 });
    const four = narrowCatalogue(catalogue, { ...EMPTY_CLUES, toes: 4 });
    expect(two.candidates.map((row) => row.animal.id)).toEqual([
      "red-deer",
      "roe-deer",
      "wild-boar",
    ]);
    expect(four.candidates.map((row) => row.animal.id)).toContain("wild-boar");
    expect(four.candidates.map((row) => row.animal.id)).not.toContain("roe-deer");
  });

  it("drops clawed canids when claw marks are absent, leaving cat and hooved animals", () => {
    const result = narrowCatalogue(catalogue, { ...EMPTY_CLUES, claws: "no" });
    const ids = result.candidates.map((row) => row.animal.id);
    expect(ids).toEqual(["domestic-cat", "red-deer", "roe-deer", "wild-boar"]);
  });

  it("narrows a large straight-line clawed print toward wolf, not fox", () => {
    const result = narrowCatalogue(catalogue, {
      ...EMPTY_CLUES,
      toes: 4,
      claws: "yes",
      width: "over-6",
      gait: "straight-line",
    });
    const ids = result.candidates.map((row) => row.animal.id);
    expect(ids).toContain("grey-wolf");
    expect(ids).not.toContain("red-fox");
    expect(ids).toContain("domestic-dog");
  });
});
