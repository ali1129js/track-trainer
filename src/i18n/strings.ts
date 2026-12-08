import { z } from "zod";
import { capitalize, countWord } from "../lib/countWords";
import type { CountWordOptions } from "../lib/countWords";
import de from "./de.json";
import en from "./en.json";
import type { Lang } from "./lang";

/** One flat file of text per language: "dotted.key": "text with {placeholders}". */
export const StringsSchema = z.record(z.string(), z.string().min(1));
export type Strings = z.infer<typeof StringsSchema>;

export const STRINGS: Readonly<Record<Lang, Strings>> = {
  en: StringsSchema.parse(en),
  de: StringsSchema.parse(de),
};

/** The only placeholders a string may use. A test rejects anything else, so typos are caught. */
export const ALLOWED_VARS = [
  "n",
  "count",
  "name",
  "lower",
  "nom",
  "Nom",
  "acc",
  "dat",
  "list",
  "min",
  "max",
  "range",
  "rangeInline",
  "gait",
  "gaitInline",
  "foot",
  "level",
  "correct",
  "total",
  "lastCorrect",
  "lastTotal",
  "bestCorrect",
  "bestTotal",
  "rounds",
  "state",
  "pattern",
  "what",
  "front",
  "hind",
  "cm",
  "low",
  "high",
  "buckets",
  "text",
] as const;

export type Vars = Readonly<Record<string, string | number>>;

/** Placeholder names used in one template, e.g. "{n} out of {total}" gives ["n", "total"]. */
export function placeholdersOf(template: string): string[] {
  return [...template.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1] ?? "");
}

export function interpolate(template: string, vars: Vars = {}): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (whole, key: string) => {
    const value = vars[key];
    return value === undefined ? whole : String(value);
  });
}

/** What a sentence needs to name an animal: with a German article and case where the file has one. */
export type AnimalWords = {
  name: string;
  lower: string;
  nom: string;
  Nom: string;
  acc: string;
  dat: string;
};

export interface NamedAnimal {
  commonName: string;
  forms?: { nom: string; acc: string; dat: string } | undefined;
}

export interface I18n {
  lang: Lang;
  /** Text for a key. A key missing in this language falls back to English, then to the key itself. */
  t(key: string, vars?: Vars): string;
  /** Plural-aware text: looks for `key.one`, `key.other` and so on, chosen by the language's rules. */
  tn(key: string, n: number, vars?: Vars): string;
  /** True when the key has its own text in this language (not just the English fallback). */
  has(key: string): boolean;
  countWord(n: number, options?: CountWordOptions): string;
  num(value: number): string;
  animal(animal: NamedAnimal): AnimalWords;
}

export function createI18n(lang: Lang, tables: Readonly<Record<Lang, Strings>> = STRINGS): I18n {
  const own = tables[lang];
  const fallback = tables.en;
  const lookup = (key: string): string | undefined => own[key] ?? fallback[key];
  const rules = new Intl.PluralRules(lang);
  const numberFormat = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });

  const t = (key: string, vars?: Vars): string => interpolate(lookup(key) ?? key, vars);
  return {
    lang,
    t,
    tn(key, n, vars) {
      const category = rules.select(n);
      const chosen =
        [`${key}.${category}`, `${key}.other`].find(
          (candidate) => lookup(candidate) !== undefined,
        ) ?? key;
      return interpolate(lookup(chosen) ?? key, { n, ...vars });
    },
    has: (key) => own[key] !== undefined,
    countWord: (n, options) => countWord(n, lang, options),
    num: (value) => numberFormat.format(value),
    animal(animal) {
      const name = animal.commonName;
      const lower = animal.forms?.nom ?? name.toLocaleLowerCase(lang);
      const nom = animal.forms?.nom ?? lower;
      return {
        name,
        lower,
        nom,
        Nom: capitalize(nom, lang),
        acc: animal.forms?.acc ?? lower,
        dat: animal.forms?.dat ?? lower,
      };
    },
  };
}

/** English, used wherever no provider is mounted (and by plain functions that take no language). */
export const ENGLISH: I18n = createI18n("en");
