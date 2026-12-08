import { capitalize, countWord, fillAnimalCount } from "../lib/countWords";
import { createI18n } from "../i18n/strings";

describe("countWord in German", () => {
  it("spells out 0 to 20", () => {
    const words = Array.from({ length: 21 }, (_, n) => countWord(n, "de"));
    expect(words).toEqual([
      "null",
      "ein",
      "zwei",
      "drei",
      "vier",
      "fünf",
      "sechs",
      "sieben",
      "acht",
      "neun",
      "zehn",
      "elf",
      "zwölf",
      "dreizehn",
      "vierzehn",
      "fünfzehn",
      "sechzehn",
      "siebzehn",
      "achtzehn",
      "neunzehn",
      "zwanzig",
    ]);
  });

  it("uses 'eins' only when no noun follows", () => {
    expect(countWord(1, "de")).toBe("ein");
    expect(countWord(1, "de", { standalone: true })).toBe("eins");
  });

  it("keeps digits above 20 and for non-integers", () => {
    expect(countWord(21, "de")).toBe("21");
    expect(countWord(2.5, "de")).toBe("2.5");
    expect(countWord(-1, "de")).toBe("-1");
  });

  it("stays the same in English", () => {
    expect(countWord(12)).toBe("twelve");
    expect(countWord(12, "en")).toBe("twelve");
  });

  it("capitalises with German rules and fills the placeholder", () => {
    expect(capitalize(countWord(12, "de"), "de")).toBe("Zwölf");
    expect(fillAnimalCount("Alle {animalCount} Tiere", 12, "de")).toBe("Alle zwölf Tiere");
  });

  it("builds a grammatical heading with the right plural", () => {
    const de = createI18n("de");
    const heading = (n: number) =>
      de.tn("list.heading", n, { count: capitalize(de.countWord(n), "de") });
    expect(heading(12)).toBe("Zwölf Tiere, denen du auf einem Brandenburger Weg begegnen kannst");
    expect(heading(4)).toBe("Vier Tiere, denen du auf einem Brandenburger Weg begegnen kannst");
    expect(heading(1)).toBe("Ein Tier, dem du auf einem Brandenburger Weg begegnen kannst");
  });
});
