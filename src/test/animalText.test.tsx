import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/I18nContext";
import { formatAnimalText } from "../lib/animalText";
import { parseCatalogue } from "../lib/schema";
import { AnimalCard } from "../screens/AnimalCard";

const raw = JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")) as unknown;
const catalogue = parseCatalogue(raw);
const first = catalogue.animals[0]!;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("animalText (TT-19)", () => {
  it("formats name, size, and track/trail clues in EN and DE", () => {
    const en = formatAnimalText(first, "en");
    expect(en).toContain(first.commonName);
    expect(en).toContain(first.scientificName);
    expect(en).toContain(`${first.widthCm.min}–${first.widthCm.max} cm`);
    expect(en).toContain("Track width:");
    expect(en).toContain("Gait:");

    const de = formatAnimalText(first, "de");
    expect(de).toContain(first.commonName);
    expect(de).toContain("Größe (Breite):");
    expect(de).toContain("Gangart:");
  });

  it("copies plain text from AnimalCard and announces polite status", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <I18nProvider lang="en">
        <AnimalCard
          catalogue={catalogue}
          animalId={first.id}
          levelId="advanced"
          onOpenAnimal={() => {}}
          onBack={() => {}}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).toContain(first.scientificName);
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });
});
