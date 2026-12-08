import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { ANIMAL_COUNT_TOKEN, countWord, fillAnimalCount } from "../lib/countWords";
import { animalsForLevel } from "../lib/levels";
import { parseCatalogue } from "../lib/schema";
import { AnimalList } from "../screens/AnimalList";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));

describe("animal counts shown in the UI follow the data", () => {
  it("spells out small counts and falls back to digits", () => {
    expect(countWord(4)).toBe("four");
    expect(countWord(12)).toBe("twelve");
    expect(countWord(21)).toBe("21");
  });

  it("fills the {animalCount} placeholder", () => {
    expect(fillAnimalCount("All {animalCount} animals.", 12)).toBe("All twelve animals.");
    expect(fillAnimalCount("No placeholder", 12)).toBe("No placeholder");
  });

  it.each(["beginner", "advanced"] as const)(
    "%s list heading shows the number of cards in that level",
    (levelId) => {
      const count = animalsForLevel(catalogue, levelId).length;
      render(
        <AnimalList
          catalogue={catalogue}
          levelId={levelId}
          onOpenAnimal={() => {}}
          onHome={() => {}}
        />,
      );
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading.textContent).toBe(
        `${countWord(count).charAt(0).toUpperCase()}${countWord(count).slice(1)} animals you may meet on a Brandenburg path`,
      );
      const grid = document.querySelector("ul.card-grid");
      expect(grid).not.toBeNull();
      expect(grid?.querySelectorAll(":scope > li")).toHaveLength(count);
    },
  );

  it("Advanced list says twelve, not the old seven", () => {
    render(
      <AnimalList
        catalogue={catalogue}
        levelId="advanced"
        onOpenAnimal={() => {}}
        onHome={() => {}}
      />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Twelve animals you may meet on a Brandenburg path",
    );
    expect(
      screen.getByText("All twelve animals, four names, and the field reasons why."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\bseven\b/i)).not.toBeInTheDocument();
  });

  it("no level tagline hard-codes a count of animals", () => {
    for (const level of catalogue.levels) {
      expect(level.tagline.replaceAll(ANIMAL_COUNT_TOKEN, "")).not.toMatch(
        /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(animals|species|cards)\b/i,
      );
    }
  });
});
