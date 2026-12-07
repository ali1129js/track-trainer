import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { TrackDiagram } from "../components/TrackDiagram";
import { EMPTY_CLUES, matchAnimal, narrowCatalogue } from "../lib/lookup";
import { scoreQuiz } from "../lib/quiz";
import { quizForLevel } from "../lib/levels";
import { parseCatalogue, type Animal } from "../lib/schema";

const raw = JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")) as unknown;
const catalogue = parseCatalogue(raw);
const NEW_IDS = ["european-hare", "red-squirrel", "eurasian-otter", "red-deer", "birds"] as const;
const sources = readFileSync(resolve("SOURCES.md"), "utf8");

function animal(id: string): Animal {
  const found = catalogue.animals.find((a) => a.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe("TT-03 new animals", () => {
  it("adds hare, squirrel, otter, red deer and a labelled bird group", () => {
    for (const id of NEW_IDS) expect(animal(id).commonName.length).toBeGreaterThan(0);
    expect(animal("birds").commonName).toBe("Birds (group)");
  });

  it("gives each new animal a credited Commons photo whose files exist", () => {
    for (const id of NEW_IDS) {
      const { trackPhoto, trailPhoto } = animal(id).images;
      const photos = [trackPhoto, trailPhoto].filter((p) => p !== null);
      expect(photos.length).toBeGreaterThan(0);
      for (const photo of photos) {
        expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
        expect(photo.author.trim().length).toBeGreaterThan(0);
        expect(existsSync(resolve("public", photo.webp))).toBe(true);
        expect(existsSync(resolve("public", photo.avif))).toBe(true);
        expect(sources).toContain(photo.author);
      }
    }
  });

  it("states disputed or variable sizes as a range, never one number", () => {
    for (const id of NEW_IDS) {
      const { min, max, typical } = animal(id).widthCm;
      expect(max).toBeGreaterThan(min);
      expect(typical.length).toBeGreaterThan(20);
    }
    expect(animal("eurasian-otter").claws.note).toMatch(/disagree/i);
  });

  it("draws an original diagram for every new animal (no 'No diagram' fallback)", () => {
    for (const id of NEW_IDS) {
      const { unmount } = render(<TrackDiagram animal={animal(id)} />);
      expect(screen.queryByText("No diagram")).toBeNull();
      expect(
        screen.getByRole("img", { name: `${animal(id).commonName} track diagram` }),
      ).toBeTruthy();
      unmount();
    }
  });

  it("covers every new animal in the Advanced quiz, and scores it", () => {
    const quiz = quizForLevel(catalogue, "advanced");
    for (const id of NEW_IDS) expect(quiz.some((item) => item.animalId === id)).toBe(true);
    const newItems = quiz.filter((item) => (NEW_IDS as readonly string[]).includes(item.animalId));
    const wrong = scoreQuiz(
      newItems,
      newItems.map((item) => ({
        questionId: item.id,
        choiceId: item.choices.find((c) => c !== item.animalId) ?? "",
      })),
    );
    expect(wrong.correct).toBe(0);
    expect(wrong.total).toBe(5);
  });

  it("lets the lookup filters find each new animal", () => {
    const hop = narrowCatalogue(catalogue, {
      ...EMPTY_CLUES,
      gait: "groups-of-4",
      width: "under-4",
    });
    const ids = hop.candidates.map((r) => r.animal.id);
    expect(ids).toContain("european-hare");
    expect(ids).toContain("red-squirrel");
    const big = narrowCatalogue(catalogue, { ...EMPTY_CLUES, kind: "hoof", width: "over-6" });
    expect(big.candidates.map((r) => r.animal.id)).toContain("red-deer");
    const otter = narrowCatalogue(catalogue, { ...EMPTY_CLUES, toes: 5, width: "over-6" });
    expect(otter.candidates.map((r) => r.animal.id)).toContain("eurasian-otter");
    const bird = matchAnimal(animal("birds"), { ...EMPTY_CLUES, kind: "paw" });
    expect(bird.reasons[0]).toBe("Birds (group) leaves bird feet, not hooves.");
  });
});
