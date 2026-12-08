import type { Lang } from "../i18n/lang";

const WORDS: Readonly<Record<Lang, readonly string[]>> = {
  en: [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
    "twenty",
  ],
  // "ein" is the form that stands before a noun ("ein Tier"); "eins" is for counting on its own.
  de: [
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
  ],
};

export interface CountWordOptions {
  /** German only: "eins" when the number stands alone, "ein" (default) when a noun follows. */
  standalone?: boolean;
}

/** Spells out 0–20 in lower case; larger or non-integer numbers stay digits. */
export function countWord(n: number, locale: Lang = "en", options: CountWordOptions = {}): string {
  if (locale === "de" && n === 1 && options.standalone) return "eins";
  const word = Number.isInteger(n) && n >= 0 ? WORDS[locale][n] : undefined;
  return word ?? String(n);
}

export function capitalize(text: string, locale: Lang = "en"): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Placeholder used in content text so a count can follow the data. */
export const ANIMAL_COUNT_TOKEN = "{animalCount}";

/** Replaces `{animalCount}` with the spelled-out count, in lower case. */
export function fillAnimalCount(text: string, count: number, locale: Lang = "en"): string {
  return text.replaceAll(ANIMAL_COUNT_TOKEN, countWord(count, locale));
}
