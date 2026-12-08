const WORDS = [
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
] as const;

/** Spells out 0–20 in lower case; larger or non-integer numbers stay digits. */
export function countWord(n: number): string {
  const word = Number.isInteger(n) && n >= 0 ? WORDS[n] : undefined;
  return word ?? String(n);
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Placeholder used in content text so a count can follow the data. */
export const ANIMAL_COUNT_TOKEN = "{animalCount}";

/** Replaces `{animalCount}` with the spelled-out count, in lower case. */
export function fillAnimalCount(text: string, count: number): string {
  return text.replaceAll(ANIMAL_COUNT_TOKEN, countWord(count));
}
