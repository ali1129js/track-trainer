import { hashFor, parseHash } from "../lib/routes";
import { DEFAULT_SCHEME, DEFAULT_THEME, loadScheme, loadTheme, saveTheme } from "../lib/prefs";

describe("prefs and routes", () => {
  it("defaults to Gloss in dark when nothing is stored", () => {
    expect(loadTheme()).toBe(DEFAULT_THEME);
    expect(loadScheme()).toBe(DEFAULT_SCHEME);
    expect(DEFAULT_THEME).toBe("gloss");
    expect(DEFAULT_SCHEME).toBe("dark");
  });

  it("keeps a saved theme and ignores junk", () => {
    saveTheme("clay");
    expect(loadTheme()).toBe("clay");
    localStorage.setItem("track-trainer.theme", "not-a-theme");
    expect(loadTheme()).toBe("gloss");
  });

  it("round-trips view hashes", () => {
    expect(parseHash("#/quiz")).toEqual({ name: "quiz" });
    expect(parseHash("#/lookup")).toEqual({ name: "lookup" });
    expect(parseHash("#/animals/red-fox")).toEqual({ name: "card", id: "red-fox" });
    expect(hashFor({ name: "card", id: "wild-boar" })).toBe("#/animals/wild-boar");
    expect(parseHash("")).toEqual({ name: "home" });
  });
});
