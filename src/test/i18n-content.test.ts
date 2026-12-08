import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  ContentOverlayError,
  applyOverlay,
  loadOverlay,
  missingContent,
  overlayUrl,
  parseOverlay,
} from "../i18n/content";
import { createI18n } from "../i18n/strings";
import { matchAnimal, EMPTY_CLUES } from "../lib/lookup";
import { parseCatalogue } from "../lib/schema";

const read = (file: string): unknown => JSON.parse(readFileSync(resolve("public", file), "utf8"));
const base = parseCatalogue(read("animals.json"));
const overlay = parseOverlay(read("animals.de.json"), base);
const german = applyOverlay(base, overlay);

describe("German content file (animals.de.json)", () => {
  it("is valid and translates everything the English file has", () => {
    expect(missingContent(base, overlay)).toEqual([]);
  });

  it("gives all 12 animals their standard German names", () => {
    expect(german.animals.map((a) => a.commonName)).toEqual([
      "Haushund",
      "Rotfuchs",
      "Grauwolf",
      "Hauskatze",
      "Reh",
      "Wildschwein",
      "Dachs",
      "Feldhase",
      "Eichhörnchen",
      "Fischotter",
      "Rothirsch",
      "Vögel (Gruppe)",
    ]);
  });

  it("leaves ids, scientific names, numbers and photo files unchanged", () => {
    for (const [i, animal] of german.animals.entries()) {
      const original = base.animals[i]!;
      expect(animal.id).toBe(original.id);
      expect(animal.scientificName).toBe(original.scientificName);
      expect(animal.toes.lookup).toEqual(original.toes.lookup);
      expect(animal.widthCm.min).toBe(original.widthCm.min);
      expect(animal.widthCm.max).toBe(original.widthCm.max);
      expect(animal.gait.typical).toBe(original.gait.typical);
      for (const key of ["trackPhoto", "trailPhoto"] as const) {
        const a = animal.images[key];
        const o = original.images[key];
        expect(a === null).toBe(o === null);
        if (a && o) {
          expect([a.webp, a.avif, a.author, a.license, a.sourceUrl, a.licenseUrl]).toEqual([
            o.webp,
            o.avif,
            o.author,
            o.license,
            o.sourceUrl,
            o.licenseUrl,
          ]);
          expect(a.alt).not.toBe(o.alt);
        }
      }
    }
  });

  it("translates every quiz question and keeps the same questions and answers", () => {
    for (const [li, level] of german.levels.entries()) {
      const original = base.levels[li]!;
      expect(level.quiz.map((q) => [q.id, q.animalId, q.choices])).toEqual(
        original.quiz.map((q) => [q.id, q.animalId, q.choices]),
      );
      for (const [qi, item] of level.quiz.entries()) {
        expect(item.prompt).not.toBe(original.quiz[qi]!.prompt);
        expect(item.why).not.toBe(original.quiz[qi]!.why);
      }
    }
  });

  it("keeps the {animalCount} placeholder and the result tokens", () => {
    const advanced = german.levels.find((l) => l.id === "advanced")!;
    expect(advanced.tagline).toContain("{animalCount}");
    for (const level of german.levels) {
      expect(level.result.allCorrect).toContain("{total}");
      expect(level.result.mixed).toContain("{correct}");
      expect(level.result.low).toContain("{total}");
    }
  });

  it("uses du, not Ihnen/Ihr, and has no em dashes", () => {
    const text = readFileSync(resolve("public/animals.de.json"), "utf8");
    expect(text).not.toMatch(/\b(Ihnen|Ihr|Ihre|Ihrem|Ihren)\b/);
    expect(text).not.toContain("—");
  });
});

describe("overlay checks and fallback", () => {
  it("rejects an unknown animal id, quiz id, level or field name", () => {
    const bad = (extra: object) => () => parseOverlay({ lang: "de", ...extra }, base);
    expect(bad({ animals: { unicorn: { presence: "x" } } })).toThrow(ContentOverlayError);
    expect(bad({ levels: { beginner: { quiz: { nope: { prompt: "x" } } } } })).toThrow(
      ContentOverlayError,
    );
    expect(bad({ levels: { expert: { label: "x" } } })).toThrow(ContentOverlayError);
    expect(bad({ animals: { "red-fox": { presense: "typo" } } })).toThrow(ContentOverlayError);
    expect(bad({ animals: { "red-fox": { fieldClues: ["only one"] } } })).toThrow(
      ContentOverlayError,
    );
  });

  it("falls back to English for anything the overlay leaves out", () => {
    const partial = parseOverlay(
      { lang: "de", animals: { "red-fox": { presence: "Nur dieser Satz." } } },
      base,
    );
    const merged = applyOverlay(base, partial);
    const fox = merged.animals.find((a) => a.id === "red-fox")!;
    const original = base.animals.find((a) => a.id === "red-fox")!;
    expect(fox.presence).toBe("Nur dieser Satz.");
    expect(fox.caution).toBe(original.caution);
    expect(fox.commonName).toBe("Rotfuchs");
    expect(merged.levels[0]!.quiz[0]!.prompt).toBe(base.levels[0]!.quiz[0]!.prompt);
    expect(missingContent(base, partial).length).toBeGreaterThan(20);
  });

  it("loads the overlay by URL, and gives null when it cannot be loaded", async () => {
    expect(overlayUrl("en")).toBeNull();
    expect(overlayUrl("de", "/track-trainer/")).toBe("/track-trainer/animals.de.json");
    const ok = vi.fn(async () => new Response(JSON.stringify(read("animals.de.json"))));
    expect((await loadOverlay("de", base, ok as unknown as typeof fetch))?.lang).toBe("de");
    const notFound = vi.fn(async () => new Response("no", { status: 404 }));
    expect(await loadOverlay("de", base, notFound as unknown as typeof fetch)).toBeNull();
    const offline = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await loadOverlay("de", base, offline as unknown as typeof fetch)).toBeNull();
    const broken = vi.fn(async () => new Response('{"lang":"de","animals":{"x":{}}}'));
    expect(await loadOverlay("de", base, broken as unknown as typeof fetch)).toBeNull();
  });
});

describe("German reasons in the lookup", () => {
  const de = createI18n("de");
  const find = (id: string) => german.animals.find((a) => a.id === id)!;

  it("name the animal with the right article and case", () => {
    const row = matchAnimal(find("roe-deer"), { ...EMPTY_CLUES, toes: 2 }, de);
    expect(row.reasons).toEqual([
      "Du hast 2 Zehen- oder Hufabdrücke gezählt. Das passt zu dem Reh.",
    ]);
    const cat = matchAnimal(find("domestic-cat"), { ...EMPTY_CLUES, gait: "pairs" }, de);
    expect(cat.mismatches[0]).toBe("Typischer für die Hauskatze ist das Spurbild „Gerade Linie“.");
    const birds = matchAnimal(find("birds"), { ...EMPTY_CLUES, kind: "hoof" }, de);
    expect(birds.mismatches[0]).toBe("Bei den Vögeln sieht man Vogelspuren, keine Hufe.");
  });
});
