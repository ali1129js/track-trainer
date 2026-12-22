import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const I18N_DIR = resolve("src/i18n");

function readRawJson(filename: string): string {
  return readFileSync(join(I18N_DIR, filename), "utf8");
}

function findDuplicateKeys(raw: string): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const match of raw.matchAll(/^\s*"([^"]+)"\s*:/gm)) {
    const key = match[1];
    if (!key) continue;
    if (seen.has(key)) duplicates.push(key);
    seen.add(key);
  }
  return duplicates;
}

describe("i18n DE/EN key parity (TT-13)", () => {
  const rawDe = readRawJson("de.json");
  const rawEn = readRawJson("en.json");
  const de = JSON.parse(rawDe) as Record<string, string>;
  const en = JSON.parse(rawEn) as Record<string, string>;

  it("has zero keys present in DE that are missing in EN, and vice versa", () => {
    const missingInEn = Object.keys(de)
      .filter((key) => !(key in en))
      .sort();
    const missingInDe = Object.keys(en)
      .filter((key) => !(key in de))
      .sort();

    expect(
      { missingInEn, missingInDe },
      `i18n key drift detected — missingInEn: ${missingInEn.join(", ") || "none"}, missingInDe: ${missingInDe.join(", ") || "none"}`,
    ).toEqual({ missingInEn: [], missingInDe: [] });
  });

  it("has no duplicate keys or empty string values in either de.json or en.json", () => {
    expect(findDuplicateKeys(rawDe)).toEqual([]);
    expect(findDuplicateKeys(rawEn)).toEqual([]);

    const emptyDe = Object.entries(de)
      .filter(([, value]) => typeof value !== "string" || value.trim().length === 0)
      .map(([key]) => key);
    const emptyEn = Object.entries(en)
      .filter(([, value]) => typeof value !== "string" || value.trim().length === 0)
      .map(([key]) => key);

    expect({ emptyDe, emptyEn }).toEqual({ emptyDe: [], emptyEn: [] });
  });

  it("every literal t() / tn() key used in src/ exists in both de.json and en.json", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== "test") walk(full);
        } else if (/\.tsx?$/.test(entry.name)) {
          files.push(full);
        }
      }
    };
    walk(resolve("src"));

    const missingInDe: string[] = [];
    const missingInEn: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/\b(?:t|tn)\(\s*"([a-zA-Z0-9.-]+)"/g)) {
        const key = m[1] ?? "";
        const inDe = key in de || Object.keys(de).some((k) => k.startsWith(`${key}.`));
        const inEn = key in en || Object.keys(en).some((k) => k.startsWith(`${key}.`));
        if (!inDe) missingInDe.push(`${file}: ${key}`);
        if (!inEn) missingInEn.push(`${file}: ${key}`);
      }
    }

    expect({ missingInDe, missingInEn }).toEqual({ missingInDe: [], missingInEn: [] });
  });
});
