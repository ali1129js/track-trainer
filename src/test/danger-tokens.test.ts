import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve("src/theme/universal.css"), "utf8");

describe("error text colour (--danger)", () => {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a: string, b: string) => {
    const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const solid = (value: string | undefined) => value?.match(/^#[0-9A-Fa-f]{6}$/)?.[0];

  it.each(["clay", "nordic", "gloss", "neon"].flatMap((t) => [`${t}|light`, `${t}|dark`]))(
    "%s has error text of at least 4.5:1 on its page, surface and input colours",
    (key) => {
      const [theme = "", scheme = ""] = key.split("|");
      const start = css.indexOf(`[data-theme="${theme}"][data-scheme="${scheme}"] {`);
      const block = css.slice(start, css.indexOf("}", start));
      const get = (name: string) =>
        solid(block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim());
      const fg = get("danger-text") ?? get("vote-against-fg");
      expect(fg, key).toBeDefined();
      for (const ground of ["bg", "surface", "surface-2", "input-bg"]) {
        const bg = get(ground);
        if (bg === undefined || fg === undefined) continue;
        expect(ratio(fg, bg), `${key}: ${fg} on ${ground} ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
