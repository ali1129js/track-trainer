import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ALLOWED_VARS, STRINGS, createI18n, placeholdersOf } from "../i18n/strings";

const en = STRINGS.en;
const de = STRINGS.de;

/** Texts that are the same in both languages on purpose (names, symbols, loanwords). */
const SAME_ON_PURPOSE = new Set([
  "lang.name.en",
  "lang.name.de",
  "lang.short.en",
  "lang.short.de",
  "theme.clay",
  "theme.nordic",
  "theme.gloss",
  "theme.neon",
  "home.quiz.title",
]);

describe("UI strings: English and German files", () => {
  it("have exactly the same keys", () => {
    const onlyEn = Object.keys(en).filter((k) => !(k in de));
    const onlyDe = Object.keys(de).filter((k) => !(k in en));
    expect({ onlyEn, onlyDe }).toEqual({ onlyEn: [], onlyDe: [] });
  });

  it("only use placeholders the code supplies, and the same plural forms", () => {
    const allowed = new Set<string>(ALLOWED_VARS);
    for (const [lang, table] of [
      ["en", en],
      ["de", de],
    ] as const) {
      for (const [key, text] of Object.entries(table)) {
        for (const name of placeholdersOf(text)) {
          expect(allowed.has(name), `${lang}:${key} uses {${name}}`).toBe(true);
        }
      }
    }
    const plural = (table: Record<string, string>) =>
      Object.keys(table)
        .filter((k) => /\.(one|other)$/.test(k))
        .sort();
    expect(plural(de)).toEqual(plural(en));
  });

  it("leave no German text identical to the English one by accident", () => {
    const same = Object.keys(en).filter((k) => en[k] === de[k] && !SAME_ON_PURPOSE.has(k));
    expect(same).toEqual([]);
  });

  it("use the informal du, never the formal Ihnen/Ihr", () => {
    for (const [key, text] of Object.entries(de)) {
      expect(text, key).not.toMatch(/\b(Ihnen|Ihr|Ihre|Ihrem|Ihren)\b/);
    }
  });

  it("every literal key used in the source exists in English", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== "test") walk(full);
        } else if (/\.tsx?$/.test(entry.name)) files.push(full);
      }
    };
    walk(resolve("src"));
    const missing: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/\b(?:t|tn)\(\s*"([a-zA-Z0-9.-]+)"/g)) {
        const key = m[1] ?? "";
        const found = key in en || Object.keys(en).some((k) => k.startsWith(`${key}.`));
        if (!found) missing.push(`${file}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("createI18n", () => {
  it("falls back to English when a German key is missing, and to the key itself last", () => {
    const tables = { en: { a: "English only", b: "Both" }, de: { b: "Beide" } };
    const i18n = createI18n("de", tables);
    expect(i18n.t("a")).toBe("English only");
    expect(i18n.t("b")).toBe("Beide");
    expect(i18n.t("nope")).toBe("nope");
    expect(i18n.has("a")).toBe(false);
  });

  it("fills placeholders and leaves unknown ones visible", () => {
    const i18n = createI18n("de");
    expect(i18n.t("quiz.score", { correct: 3, total: 4 })).toBe("3 von 4 richtig.");
    expect(i18n.t("quiz.score", { correct: 3 })).toBe("3 von {total} richtig.");
  });

  it("picks German plural forms", () => {
    const i18n = createI18n("de");
    expect(i18n.tn("lookup.fit", 1)).toBe("1 Tier passt noch");
    expect(i18n.tn("lookup.fit", 5)).toBe("5 Tiere passen noch");
    expect(i18n.tn("progress.rounds", 1)).toBe("1 Runde");
    expect(i18n.tn("progress.rounds", 3)).toBe("3 Runden");
  });

  it("formats numbers the way the language writes them", () => {
    expect(createI18n("de").num(4.5)).toBe("4,5");
    expect(createI18n("en").num(4.5)).toBe("4.5");
  });
});
