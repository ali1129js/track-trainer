import { hashFor, parseHash } from "../lib/routes";
import {
  DEFAULT_LEVEL,
  DEFAULT_SCHEME,
  DEFAULT_THEME,
  PREFS_KEY,
  SCHEME_KEY,
  THEME_KEY,
  backupPrefs,
  loadLevel,
  loadPrefs,
  loadScheme,
  loadTheme,
  saveLevel,
  savePrefs,
  saveTheme,
} from "../lib/prefs";

describe("prefs and routes", () => {
  it("defaults to Beginner, Gloss and dark when nothing is stored", () => {
    expect(loadTheme()).toBe(DEFAULT_THEME);
    expect(loadScheme()).toBe(DEFAULT_SCHEME);
    expect(loadLevel()).toBe(DEFAULT_LEVEL);
    expect(DEFAULT_THEME).toBe("gloss");
    expect(DEFAULT_SCHEME).toBe("dark");
    expect(DEFAULT_LEVEL).toBe("beginner");
    expect(localStorage.getItem(PREFS_KEY)).toBeNull();
  });

  it("keeps a saved theme and ignores junk without wiping the backup", () => {
    saveTheme("clay");
    expect(loadTheme()).toBe("clay");
    const before = localStorage.getItem(PREFS_KEY);
    expect(before).toBeTruthy();
    localStorage.setItem(PREFS_KEY, "not-json");
    expect(loadTheme()).toBe("gloss");
    expect(loadLevel()).toBe("beginner");
    const backups = Object.keys(localStorage).filter((key) =>
      key.startsWith(`${PREFS_KEY}.backup.`),
    );
    expect(backups.length).toBeGreaterThan(0);
    expect(localStorage.getItem(backups[0]!)).toBe("not-json");
  });

  it("migrates legacy theme and scheme keys into a versioned blob and never deletes them", () => {
    localStorage.setItem(THEME_KEY, JSON.stringify("nordic"));
    localStorage.setItem(SCHEME_KEY, JSON.stringify("light"));
    const prefs = loadPrefs();
    expect(prefs).toEqual({
      version: 1,
      theme: "nordic",
      scheme: "light",
      motion: "static",
      level: "beginner",
    });
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!)).toEqual(prefs);
    expect(localStorage.getItem(THEME_KEY)).toBe(JSON.stringify("nordic"));
    expect(localStorage.getItem(SCHEME_KEY)).toBe(JSON.stringify("light"));
  });

  it("keeps valid fields when a versioned blob has a broken level", () => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        version: 1,
        theme: "clay",
        scheme: "light",
        motion: "animated",
        level: "expert",
      }),
    );
    const prefs = loadPrefs();
    expect(prefs.theme).toBe("clay");
    expect(prefs.scheme).toBe("light");
    expect(prefs.motion).toBe("animated");
    expect(prefs.level).toBe("beginner");
    expect(Object.keys(localStorage).some((key) => key.startsWith(`${PREFS_KEY}.backup.`))).toBe(
      true,
    );
  });

  it("saves a level without dropping the rest of the prefs", () => {
    saveTheme("neon");
    saveLevel("advanced");
    expect(loadPrefs()).toEqual({
      version: 1,
      theme: "neon",
      scheme: "dark",
      motion: "static",
      level: "advanced",
    });
    savePrefs({ scheme: "light" });
    expect(loadLevel()).toBe("advanced");
    expect(loadTheme()).toBe("neon");
    expect(loadScheme()).toBe("light");
  });

  it("round-trips view hashes", () => {
    expect(parseHash("#/quiz")).toEqual({ name: "quiz" });
    expect(parseHash("#/lookup")).toEqual({ name: "lookup" });
    expect(parseHash("#/animals/red-fox")).toEqual({ name: "card", id: "red-fox" });
    expect(hashFor({ name: "card", id: "wild-boar" })).toBe("#/animals/wild-boar");
    expect(parseHash("")).toEqual({ name: "home" });
  });

  it("writes a timestamped backup without removing the original key", () => {
    const key = backupPrefs("keep-me", 123);
    expect(key).toBe(`${PREFS_KEY}.backup.123`);
    expect(localStorage.getItem(key!)).toBe("keep-me");
  });
});
