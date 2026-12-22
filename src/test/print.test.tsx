import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/I18nContext";
import { parseCatalogue } from "../lib/schema";
import { AnimalCard } from "../screens/AnimalCard";
import { Lookup } from "../screens/Lookup";

const raw = JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")) as unknown;
const catalogue = parseCatalogue(raw);
const firstAnimal = catalogue.animals[0]!;

describe("print view (TT-18)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls window.print() from AnimalCard in EN and DE", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();

    const { rerender } = render(
      <I18nProvider lang="en">
        <AnimalCard
          catalogue={catalogue}
          animalId={firstAnimal.id}
          levelId="advanced"
          onOpenAnimal={() => {}}
          onBack={() => {}}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    rerender(
      <I18nProvider lang="de">
        <AnimalCard
          catalogue={catalogue}
          animalId={firstAnimal.id}
          levelId="advanced"
          onOpenAnimal={() => {}}
          onBack={() => {}}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Drucken" }));
    expect(printSpy).toHaveBeenCalledTimes(2);
  });

  it("calls window.print() from Lookup in EN and DE", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();

    const { rerender } = render(
      <I18nProvider lang="en">
        <Lookup
          catalogue={catalogue}
          levelId="advanced"
          onOpenAnimal={() => {}}
          onHome={() => {}}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    rerender(
      <I18nProvider lang="de">
        <Lookup
          catalogue={catalogue}
          levelId="advanced"
          onOpenAnimal={() => {}}
          onHome={() => {}}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Drucken" }));
    expect(printSpy).toHaveBeenCalledTimes(2);
  });

  it("defines @media print rules hiding nav controls, PWA status, and clue pills", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toContain("@media print");
    expect(css).toContain(".app-header .controls");
    expect(css).toContain(".clue-pills");
  });
});
